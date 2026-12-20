import { ViewportScroller } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { AccountService } from 'src/app/shared/services/account.service';
import { SharedModule } from 'src/app/shared/shared.module';
import { environment } from 'src/environments/environment';
import { RecipeCartComponent } from '../components/recipe-cart/recipe-cart.component';
import { RecipeFavoriteComponent } from '../components/recipe-favorite/recipe-favorite.component';
import { RecipeComponent } from './recipe.component';

describe('RecipeComponent', () => {
  const url = environment.apiUrl + 'Recipes/';
  const recipe = {
    id: 'salad', title: 'Salad', description: 'Fresh greens', category: 'Lunch',
    servings: 2, preparationTime: 5, cookingTime: 0, tags: [], likedByUsers: [],
    ingredients: [{ name: 'Lettuce', quantity: '1', unit: '' }], instructions: ['Wash.']
  };
  let fixture: ComponentFixture<RecipeComponent>;
  let page: HTMLElement;
  let http: HttpTestingController;
  let scroll: jasmine.Spy;
  const paramMap = new BehaviorSubject(convertToParamMap({ recipeId: recipe.id }));

  beforeEach(() => {
    paramMap.next(convertToParamMap({ recipeId: recipe.id }));
    TestBed.configureTestingModule({
      declarations: [RecipeComponent, RecipeCartComponent, RecipeFavoriteComponent],
      imports: [SharedModule, NoopAnimationsModule],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { paramMap } },
        { provide: AccountService, useValue: { currentUser: signal({ userId: 'reader', nick: 'Jo' }), roles: signal([]) } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    scroll = spyOn(TestBed.inject(ViewportScroller), 'scrollToPosition');
    fixture = TestBed.createComponent(RecipeComponent);
    page = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  async function renderRecipe(data = recipe) {
    http.expectOne(url + data.id).flush(data);
    fixture.detectChanges();
    await page.querySelector('img')!.decode();
  }

  it('offers a retry instead of leaving a failed load in the loading state', async () => {
    expect(page.querySelector('[aria-busy="true"]')).not.toBeNull();
    http.expectOne(url + recipe.id).flush(null, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(page.querySelector('[aria-busy="true"]')).toBeNull();
    page.querySelector('button')!.click();
    await renderRecipe();
    expect(page.querySelector('h1')?.textContent).toBe(recipe.title);
  });

  it('keeps progress on a like, then resets the page and checklist for another recipe', async () => {
    await renderRecipe();
    page.querySelector('input')!.click();
    page.querySelector<HTMLButtonElement>('button[aria-pressed="false"]')!.click();
    http.expectOne({ method: 'POST', url: url + recipe.id + '/likeToggle' }).flush(true);
    http.expectOne(url + recipe.id).flush({ ...recipe, likedByUsers: ['reader'] });
    fixture.detectChanges();
    expect(page.querySelector('button[aria-pressed="true"]')).not.toBeNull();
    expect(page.querySelector('input')!.checked).toBeTrue();
    expect(scroll).toHaveBeenCalledOnceWith([0, 0]);

    paramMap.next(convertToParamMap({ recipeId: 'soup' }));
    fixture.detectChanges();
    expect(page.querySelector('article')).toBeNull();
    await renderRecipe({ ...recipe, id: 'soup', title: 'Soup' });
    expect(page.querySelector('input')!.checked).toBeFalse();
    expect(scroll).toHaveBeenCalledTimes(2);
  });
});
