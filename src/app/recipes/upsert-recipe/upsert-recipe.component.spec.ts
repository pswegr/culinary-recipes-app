import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { I18nService } from 'src/app/shared/services/i18n.service';
import { SharedModule } from 'src/app/shared/shared.module';
import { environment } from 'src/environments/environment';
import { FileInputComponent } from './custom-controls/file-input/file-input.component';
import { UpsertRecipeComponent } from './upsert-recipe.component';

describe('UpsertRecipeComponent', () => {
  let fixture: ComponentFixture<UpsertRecipeComponent>;
  let component: UpsertRecipeComponent;
  let http: HttpTestingController;
  let i18n: I18nService;
  let navigate: jasmine.Spy;
  const url = environment.apiUrl + 'Recipes/';
  const saveUrl = url + 'UpsertWithImage';
  const recipe = {
    id: 'existing', title: 'Salad', description: 'Simple salad', category: 'Lunch',
    servings: 2, cookingTime: 0, preparationTime: 5, published: false, tags: [],
    ingredients: [{name: 'Cucumber', quantity: '1/2', unit: ''}], instructions: ['Slice.']
  };

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function open(edit = false, failLoad = false): Promise<void> {
    TestBed.configureTestingModule({
      declarations: [UpsertRecipeComponent, FileInputComponent],
      imports: [SharedModule, FormsModule, ReactiveFormsModule, NoopAnimationsModule],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap(edit ? { recipeId: recipe.id } : {})) } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    i18n = TestBed.inject(I18nService);
    i18n.setLanguage('en');
    navigate = spyOn(TestBed.inject(Router), 'navigate');
    fixture = TestBed.createComponent(UpsertRecipeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne(url + 'Categories').flush([]);
    http.expectOne(url + 'TagsForNewRecipe').flush([]);
    if (edit) {
      const request = http.expectOne(url + recipe.id);
      if (failLoad) {
        request.flush(null, { status: 404, statusText: 'Not Found' });
      } else {
        request.flush(recipe);
      }
    }
    await render();
  }

  function input(selector: string, value: string): HTMLInputElement {
    const field = fixture.nativeElement.querySelector(selector);
    field.value = value;
    field.dispatchEvent(new Event('input'));
    return field;
  }

  function messages(): string {
    return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('mat-error, [role=alert]'))
      .map(node => node.textContent).join(' ');
  }

  afterEach(() => {
    http.verify();
    localStorage.removeItem('upsertRecipeDraft:new');
    localStorage.removeItem('upsertRecipeDraft:existing');
  });

  it('reveals errors on Save and translates the visible errors without losing the draft', async () => {
    await open();
    expect(messages()).toBe('');
    input('[name=title]', '   ');
    input('[name=description]', 'First try');
    fixture.nativeElement.querySelector('.r-header-actions button:last-child').click();
    await render();
    expect(messages()).toContain('Enter a recipe title.');
    expect(messages()).toContain('Enter a whole number of servings');
    expect(messages()).toContain('Add at least one ingredient.');
    expect(messages()).toContain('Add at least one instruction.');
    expect(messages()).toContain('Enter or select a category.');
    i18n.setLanguage('pl');
    await render();
    expect(messages()).toContain('Podaj tytuł przepisu.');
    expect(messages()).toContain('Dodaj co najmniej jeden składnik.');
    expect(messages()).not.toContain('recipes.upsert');
    expect(component.recipe().description).toBe('First try');
    http.expectNone(saveUrl);
  });

  it('rejects invalid numbers on edit, redirects to the first invalid step and resets on revert', async () => {
    await open(true);
    component.myStepper.selectedIndex = 3;
    input('[name=servings]', '1.5');
    input('[name=cookingTime]', '-1');
    input('[name=preparationTime]', '');
    input('[name=category]', ' ');
    component.save();
    await render();
    expect(component.myStepper.selectedIndex).toBe(0);
    expect(messages()).toContain('whole number of servings');
    expect(messages()).toContain('cooking time');
    expect(messages()).toContain('preparation time');
    input('[name=servings]', '2147483648');
    await render();
    expect(messages()).toContain('Enter a number no greater than 2147483647.');
    component.revertChanges();
    await render();
    expect(component.recipe().servings).toBe(2);
    expect(messages()).toBe('');
    http.expectNone(saveUrl);
  });

  it('clears touched fields, partial entries and validation messages when starting over', async () => {
    await open();
    fixture.nativeElement.querySelector('button[type=submit]').click();
    component.myStepper.selectedIndex = 1;
    input('[formControlName=name]', 'Basil');
    component.addNewIngredient();
    component.save();
    await render();
    expect(messages()).toContain('Enter a recipe title.');
    component.revertChanges();
    await render();
    expect(messages()).toBe('');
    expect(component.ingredient.controls.name.value).toBe('');
    expect(component.recipe().servings).toBe(0);
    expect(component.myStepper.selectedIndex).toBe(0);
  });

  it('keeps invalid entries out of lists and saves a valid new recipe once', async () => {
    await open();
    fixture.nativeElement.querySelector('button[type=submit]').click();
    await render();
    expect(component.myStepper.selectedIndex).toBe(0);
    input('[name=title]', 'Salad');
    input('[name=description]', 'Simple salad');
    input('[name=servings]', '1');
    component.next();
    component.next();
    await render();
    expect(component.myStepper.selectedIndex).toBe(1);
    expect(messages()).toContain('Add at least one ingredient.');
    input('[formControlName=name]', '  ');
    component.addNewIngredient();
    await render();
    expect(component.recipe().ingredients).toEqual([]);
    expect(messages()).toContain('Enter a quantity.');
    input('[formControlName=name]', ' Cucumber ');
    const quantity = input('[formControlName=quantity]', ' 1/2 ');
    quantity.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    component.next();
    await render();
    expect(component.myStepper.selectedIndex).toBe(2);
    expect(component.recipe().ingredients).toEqual(recipe.ingredients);
    const step = input('.d-new-instruction textarea', ' ');
    step.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await render();
    expect(component.recipe().instructions).toEqual([]);
    expect(messages()).toContain('Enter an instruction.');
    input('.d-new-instruction textarea', ' Slice. ');
    component.addNewInstruction();
    component.next();
    input('[name=category]', recipe.category);
    await render();
    expect(messages()).toBe('');
    component.save();
    component.save();
    const request = http.expectOne(saveUrl);
    const body = JSON.parse(request.request.body.get('recipe'));
    expect(body.id).toBe('');
    expect(body.instructions).toEqual(recipe.instructions);
    expect(body.ingredients).toEqual(recipe.ingredients);
    expect(body.cookingTime).toBe(0);
    request.flush(body, { status: 201, statusText: 'Created' });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('upsertRecipeDraft:new')).toBeNull();
  });

  it('keeps committed rows intact during edits and blocks unfinished changes', async () => {
    await open(true);
    component.editIngredient(0);
    component.ingredient.controls.name.setValue('');
    component.addNewIngredient();
    component.editInstruction(0);
    component.save();
    await render();
    expect(component.myStepper.selectedIndex).toBe(1);
    expect(component.recipe().ingredients).toEqual(recipe.ingredients);
    expect(component.recipe().instructions).toEqual(recipe.instructions);
    component.cancelIngredient();
    component.save();
    expect(component.myStepper.selectedIndex).toBe(2);
    component.instruction.setValue('Dice.');
    component.addNewInstruction();
    expect(component.recipe().instructions).toEqual(['Dice.']);
    component.deleteIngredient(0);
    component.save();
    expect(component.myStepper.selectedIndex).toBe(1);
    http.expectNone(saveUrl);
  });

  it('lets an incomplete edit draft be repaired without losing the target recipe', async () => {
    localStorage.setItem('upsertRecipeDraft:existing', JSON.stringify({
      version: 1,
      recipe: { ...recipe, id: '', ingredients: [null], instructions: ['  '] }
    }));
    await open(true);
    component.save();
    await render();
    expect(messages()).toContain('each ingredient has a name and a quantity');
    expect(messages()).toContain('Fill in or remove any blank instructions.');
    http.expectNone(saveUrl);
    component.editIngredient(0);
    component.ingredient.setValue(recipe.ingredients[0]);
    component.addNewIngredient();
    component.editInstruction(0);
    component.instruction.setValue('Slice.');
    component.addNewInstruction();
    component.save();
    const request = http.expectOne(saveUrl);
    expect(JSON.parse(request.request.body.get('recipe'))).toEqual(recipe);
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('shows translated list errors from the API until the affected rows are corrected', async () => {
    await open(true);
    component.save();
    http.expectOne(saveUrl).flush({ errors: { ingredients: ['invalid'], instructions: ['invalid'] } },
      { status: 400, statusText: 'Bad Request' });
    i18n.setLanguage('pl');
    await render();
    expect(component.myStepper.selectedIndex).toBe(1);
    expect(messages()).toContain('Sprawdź, czy każdy składnik ma nazwę i ilość.');
    component.editIngredient(0);
    component.ingredient.controls.quantity.setValue('1');
    component.addNewIngredient();
    component.save();
    await render();
    expect(component.myStepper.selectedIndex).toBe(2);
    expect(messages()).toBe('Uzupełnij lub usuń puste kroki.');
    http.expectNone(saveUrl);
  });

  it('translates server feedback, keeps the edit ID and photo, and clears the draft only on success', async () => {
    await open(true);
    const photo = new File(['image'], 'salad.png', { type: 'image/png' });
    component.fileInput!.onFileSelected({ target: { files: [photo] } });
    component.save();
    http.expectOne(saveUrl).flush({ errors: { category: ['required'] } }, { status: 400, statusText: 'Bad Request' });
    await render();
    expect(component.myStepper.selectedIndex).toBe(3);
    expect(messages()).toContain('Enter or select a category.');
    expect(component.fileInput!.fileName).toBe(photo.name);
    input('[name=category]', 'Dinner');
    component.save();
    http.expectOne(saveUrl).flush(null, { status: 500, statusText: 'Server Error' });
    i18n.setLanguage('pl');
    await render();
    expect(messages()).toContain('Nie udało się zapisać przepisu.');
    expect(navigate).not.toHaveBeenCalled();
    expect(localStorage.getItem('upsertRecipeDraft:existing')).toContain('Dinner');
    component.save();
    const request = http.expectOne(saveUrl);
    expect(JSON.parse(request.request.body.get('recipe')).id).toBe(recipe.id);
    expect(request.request.body.get('photo').name).toBe(photo.name);
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('upsertRecipeDraft:existing')).toBeNull();
  });

  it('does not turn a failed edit load into a create', async () => {
    await open(true, true);
    expect(messages()).toContain('Failed to load recipe.');
    component.save();
    http.expectNone(saveUrl);
  });
});
