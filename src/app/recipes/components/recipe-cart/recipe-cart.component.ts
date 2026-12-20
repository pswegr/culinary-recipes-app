import { Component, input, output } from '@angular/core';
import { RecipeModel } from 'src/app/shared/models/recipe.model';

@Component({
  selector: 'app-recipe-cart',
  templateUrl: './recipe-cart.component.html',
  styleUrl: './recipe-cart.component.scss',
  standalone: false
})
export class RecipeCartComponent {
  readonly recipe = input.required<RecipeModel>();
  readonly likeToggleClicked = output<string>();
}
