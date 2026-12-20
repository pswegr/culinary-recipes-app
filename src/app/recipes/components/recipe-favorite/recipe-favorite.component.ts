import { Component, computed, inject, input, output } from '@angular/core';
import { RecipeModel } from 'src/app/shared/models/recipe.model';
import { AccountService } from 'src/app/shared/services/account.service';

@Component({
  selector: 'app-recipe-favorite',
  templateUrl: './recipe-favorite.component.html',
  styleUrl: './recipe-favorite.component.scss',
  standalone: false
})
export class RecipeFavoriteComponent {
  readonly recipe = input.required<RecipeModel>();
  readonly likeToggleClicked = output<string>();

  private readonly accountService = inject(AccountService);
  protected readonly isLiked = computed(() => {
    const userId = this.accountService.currentUser()?.userId;
    return !!userId && this.recipe().likedByUsers.includes(userId);
  });
}
