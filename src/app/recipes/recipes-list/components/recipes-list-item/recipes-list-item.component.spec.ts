import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { AccountService } from 'src/app/shared/services/account.service';
import { SharedModule } from 'src/app/shared/shared.module';
import { RecipeFavoriteComponent } from '../../../components/recipe-favorite/recipe-favorite.component';
import { RecipesListItemComponent } from './recipes-list-item.component';

describe('RecipesListItemComponent', () => {
  it('emits the recipe id when a signed-in reader toggles the card favorite', () => {
    TestBed.configureTestingModule({
      declarations: [RecipesListItemComponent, RecipeFavoriteComponent],
      imports: [SharedModule, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: AccountService, useValue: { currentUser: signal({ userId: 'reader', nick: 'Sam' }), roles: signal([]) } }
      ]
    });
    const fixture = TestBed.createComponent(RecipesListItemComponent);
    const card = fixture.componentInstance;
    card.recipe = {
      id: 'salad', title: 'Salad', description: 'Fresh greens', category: 'Lunch',
      servings: 2, preparationTime: 5, cookingTime: 0, published: true,
      tags: [], ingredients: [], instructions: [], likedByUsers: ['reader']
    };
    const emit = spyOn(card.likeToggleClicked, 'emit');
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('app-recipe-favorite button');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    button.click();
    expect(emit).toHaveBeenCalledOnceWith('salad');
  });
});
