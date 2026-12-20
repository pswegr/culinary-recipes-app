import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { RecipeModel } from 'src/app/shared/models/recipe.model';
import { AccountService } from 'src/app/shared/services/account.service';
import { I18nService } from 'src/app/shared/services/i18n.service';
import { SharedModule } from 'src/app/shared/shared.module';
import { RecipeFavoriteComponent } from '../recipe-favorite/recipe-favorite.component';
import { RecipeCartComponent } from './recipe-cart.component';

describe('RecipeCartComponent', () => {
  const recipe: RecipeModel = {
    id: 'salad', title: 'Tomato salad', description: 'A quick side dish', category: 'Lunch',
    servings: 2, preparationTime: 5, cookingTime: 0, published: true, createdBy: 'Sam',
    tags: ['quick & easy'], likedByUsers: ['reader'],
    ingredients: [{ name: 'Tomatoes', quantity: '250', unit: 'g' }],
    instructions: ['Slice the tomatoes.\n\n', 'Season and serve.']
  };
  let fixture: ComponentFixture<RecipeCartComponent>;
  let page: HTMLElement;
  const currentUser = signal<{ userId: string; nick: string } | null>(null);

  beforeEach(async () => {
    currentUser.set(null);
    TestBed.configureTestingModule({
      declarations: [RecipeCartComponent, RecipeFavoriteComponent],
      imports: [SharedModule, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: AccountService, useValue: { currentUser, roles: signal([]) } }
      ]
    });
    fixture = TestBed.createComponent(RecipeCartComponent);
    fixture.componentRef.setInput('recipe', recipe);
    page = fixture.nativeElement;
    fixture.detectChanges();
    await page.querySelector('img')!.decode();
  });

  it('displays the fallback photo, time units, ingredient amounts and ordered steps', () => {
    expect(page.querySelector('h1')?.textContent).toBe(recipe.title);
    expect(page.querySelector('img')?.getAttribute('src')).toBe('/assets/default/meal.jpg');
    expect(page.querySelector('img')!.clientHeight).toBeGreaterThan(0);
    expect(Array.from(page.querySelectorAll('dd'), el => el.textContent)).toEqual(['5 min', '0 min', '2']);
    expect(page.querySelector('label')?.textContent).toContain('250 g');
    expect(Array.from(page.querySelectorAll('ol li span:last-child'), el => el.textContent))
      .toEqual(['Slice the tomatoes.', 'Season and serve.']);
  });

  it('links to the correct filter and offers login to guests without an edit action', () => {
    expect(page.querySelector('nav a')?.getAttribute('href')).toContain('/recipes?tag=quick%20%26%20easy');
    expect(page.querySelector('a[href*="category=Lunch"]')).not.toBeNull();
    expect(page.querySelector('app-recipe-favorite a')?.getAttribute('href')).toContain('/account/login');
    expect(page.querySelector('a[href*="upsert"]')).toBeNull();
  });

  it('shows the owner edit action and translates the recipe without resetting the checklist', () => {
    currentUser.set({ userId: 'owner', nick: 'Sam' });
    fixture.detectChanges();
    expect(page.querySelector('a[href*="upsert"]')?.getAttribute('href')).toContain('/recipes/upsert/salad');
    page.querySelector('input')!.click();
    const i18n = TestBed.inject(I18nService);
    const previous = i18n.currentLanguage();
    i18n.setLanguage('pl');
    fixture.detectChanges();
    expect(page.querySelector('h2')?.textContent).toBe('Składniki');
    expect(page.querySelector('input')!.checked).toBeTrue();
    i18n.setLanguage(previous);
  });
});
