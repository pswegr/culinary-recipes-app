import { ViewportScroller } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject, catchError, distinctUntilChanged, map, of, startWith, switchMap, tap } from 'rxjs';
import { RecipesService } from '../../shared/services/recipes.service';

@Component({
  selector: 'app-recipe',
  templateUrl: './recipe.component.html',
  styleUrls: ['./recipe.component.scss'],
  standalone: false
})
export class RecipeComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly recipesService = inject(RecipesService);
  private readonly viewport = inject(ViewportScroller);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);
  private readonly refreshToken = new BehaviorSubject<void>(undefined);

  readonly detail$ = this.route.paramMap.pipe(
    map(params => params.get('recipeId')!),
    distinctUntilChanged(),
    tap(() => this.viewport.scrollToPosition([0, 0])),
    switchMap(recipeId => this.refreshToken.pipe(
      switchMap(() => this.recipesService.getRecipe(recipeId).pipe(
        tap(recipe => {
          this.titleService.setTitle(`${recipe.title} - Netreci - Recipes with Passion / przepisy kulinarne`);
          this.metaService.updateTag({ name: 'description', content: `${recipe.title} - ${recipe.description} - Netreci - Recipes with Passion` });
        }),
        map(recipe => ({ recipe })),
        catchError(() => of({ recipe: null }))
      )),
      // Clear the previous dish on navigation, but keep the page in place when liking it.
      startWith(null)
    ))
  );

  retry() {
    this.refreshToken.next();
  }

  onLikeToggle(recipeId: string) {
    this.recipesService.likeToggle(recipeId).subscribe(() => this.refreshToken.next());
  }
}
