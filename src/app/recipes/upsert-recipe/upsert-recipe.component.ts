import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild, effect, inject } from '@angular/core';
import { RecipeModel } from 'src/app/shared/models/recipe.model';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { Observable, Subject, Subscription, map } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { StepperOrientation } from '@angular/cdk/stepper';
import { MatStepper } from '@angular/material/stepper';
import { ErrorStateMatcher } from '@angular/material/core';
import { ThemeModeService } from 'src/app/shared/services/theme-mode.service';
import { takeUntil } from 'rxjs/operators';
import { FileInputComponent } from './custom-controls/file-input/file-input.component';
import { MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { FormControl, FormGroup, NgForm, NgModel, Validators } from '@angular/forms';
import { MatChipInputEvent } from '@angular/material/chips';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { UpsertRecipeStore } from './upsert-recipe.store';
import { I18nService } from 'src/app/shared/services/i18n.service';

const nonBlank = /\S/;
const requiredText = [Validators.required, Validators.pattern(nonBlank)];

@Component({
    selector: 'app-upsert-recipe',
    templateUrl: './upsert-recipe.component.html',
    styleUrls: ['./upsert-recipe.component.scss'],
    providers: [UpsertRecipeStore],
    standalone: false
})
export class UpsertRecipeComponent implements OnInit, OnDestroy {
  @ViewChild('stepper') myStepper!: MatStepper;
  @ViewChild('detailsForm') detailsForm!: NgForm;
  @ViewChild('categoryInput') categoryInput!: NgModel;
  @ViewChild(FileInputComponent) fileInput: FileInputComponent | null = null;
  @ViewChild('tagInput') tagInput!: ElementRef<HTMLInputElement>;
  tagCtrl = new FormControl('');
  recipeId: string | null = null;
  readonly stepperOrientation: Observable<StepperOrientation>;
  readonly isDarkMode = this.themeModeService.isDark;
  separatorKeysCodes: number[] = [ENTER, COMMA];

  destroy$ = new Subject<void>();
  uploadSub = new Subscription();

  readonly recipe = this.upsertRecipeStore.recipe;
  readonly filteredOptions = this.upsertRecipeStore.filteredCategories;
  readonly availableTags = this.upsertRecipeStore.availableTags;
  readonly isLoading = this.upsertRecipeStore.isLoading;
  readonly isSaving = this.upsertRecipeStore.isSaving;
  readonly loadError = this.upsertRecipeStore.error;

  readonly nonBlank = nonBlank;
  readonly numericFields = [
    { name: 'servings', min: 1 },
    { name: 'cookingTime', min: 0 },
    { name: 'preparationTime', min: 0 }
  ] as const;
  readonly maxInteger = 2147483647;
  readonly maxInstructions = 11;
  // The stepper otherwise marks the empty editor invalid after adding a row and leaving its step.
  readonly itemErrorMatcher = inject(ErrorStateMatcher);
  readonly ingredient = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: requiredText }),
    quantity: new FormControl('', { nonNullable: true, validators: requiredText }),
    unit: new FormControl('', { nonNullable: true })
  });
  readonly instruction = new FormControl('', { nonNullable: true, validators: requiredText });
  editingIngredient: number | null = null;
  editingInstruction: number | null = null;
  checkIngredients = false;
  checkInstructions = false;
  saveError: string | null = null;
  private ingredientServerError: string | null = null;
  private instructionServerError: string | null = null;

  constructor(breakpointObserver: BreakpointObserver,
    private route: ActivatedRoute,
    private router: Router,
    private upsertRecipeStore: UpsertRecipeStore,
    private themeModeService: ThemeModeService,
    private announcer: LiveAnnouncer,
    private i18nService: I18nService) {
    this.stepperOrientation = breakpointObserver
      .observe('(max-width: 700px)')
      .pipe(map(({matches}) => (matches ? 'vertical' : 'horizontal')));

    effect(() => {
      const progress = this.upsertRecipeStore.uploadProgress();
      if (this.fileInput) {
        this.fileInput.uploadProgress = progress;
      }
    });
  }

  ngOnDestroy(): void {
    this.uploadSub.unsubscribe();
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        this.recipeId = params.get('recipeId');
        this.resetEditor();
        this.upsertRecipeStore.init(this.recipeId);
      });
  }

  categoryChanged(event: string): void {
    this.updateRecipeField('category', event);
    this.upsertRecipeStore.setCategoryFilter(event);
  }

  get editorDisabled(): boolean {
    return this.isLoading() || this.isSaving() || (!!this.recipeId && !this.upsertRecipeStore.originalRecipe());
  }

  updateRecipeField<K extends keyof RecipeModel>(key: K, value: RecipeModel[K]): void {
    this.upsertRecipeStore.updateRecipeField(key, value);
  }

  revertChanges(): void {
    this.upsertRecipeStore.revertToOriginal();
    this.resetEditor();
  }

  private resetEditor(): void {
    this.checkIngredients = this.checkInstructions = false;
    this.saveError = this.ingredientServerError = this.instructionServerError = null;
    this.detailsForm?.resetForm(this.recipe());
    this.categoryInput?.control.markAsUntouched();
    this.categoryInput?.control.updateValueAndValidity();
    this.cancelIngredient();
    this.cancelInstruction();
    this.tagCtrl.reset();
    this.fileInput?.reset();
    if (this.myStepper) {
      this.myStepper.selectedIndex = 0;
      this.myStepper.steps.forEach(step => step.interacted = false);
    }
  }

  get ingredientError(): string | null {
    if (this.pendingIngredient) {
      return 'recipes.upsert.validation.finishIngredient';
    }
    const items = this.recipe().ingredients;
    if (!items.length) {
      return 'recipes.upsert.validation.ingredientsRequired';
    }
    if (items.some(item => !item?.name?.trim() || !item.quantity?.trim())) {
      return 'recipes.upsert.validation.ingredientsInvalid';
    }
    return this.ingredientServerError;
  }

  get instructionError(): string | null {
    if (this.pendingInstruction) {
      return 'recipes.upsert.validation.finishInstruction';
    }
    const steps = this.recipe().instructions;
    if (!steps.length) {
      return 'recipes.upsert.validation.instructionsRequired';
    }
    if (steps.some(step => !step?.trim())) {
      return 'recipes.upsert.validation.instructionsInvalid';
    }
    return this.instructionServerError;
  }

  get pendingIngredient(): boolean {
    return this.editingIngredient !== null || Object.values(this.ingredient.value).some(value => value?.trim());
  }

  get pendingInstruction(): boolean {
    return this.editingInstruction !== null || !!this.instruction.value.trim();
  }

  get instructionLimitReached(): boolean {
    return this.editingInstruction === null && this.recipe().instructions.length >= this.maxInstructions;
  }

  private validateStep(step: number): boolean {
    if (step === 0) {
      this.detailsForm.form.markAllAsTouched();
      return !!this.detailsForm.valid;
    }
    if (step === 1) {
      this.checkIngredients = true;
      if (this.pendingIngredient) {
        this.ingredient.markAllAsTouched();
      }
      return !this.ingredientError;
    }
    if (step === 2) {
      this.checkInstructions = true;
      if (this.pendingInstruction) {
        this.instruction.markAsTouched();
      }
      return !this.instructionError;
    }
    this.categoryInput.control.markAsTouched();
    return !!this.categoryInput.valid;
  }

  next(): void {
    if (this.validateStep(this.myStepper.selectedIndex)) {
      this.myStepper.next();
    }
  }

  private showErrors(): boolean {
    const validity = this.myStepper.steps.map((_, index) => this.validateStep(index));
    const firstInvalid = validity.indexOf(false);
    if (firstInvalid === -1) {
      return false;
    }
    this.myStepper.selectedIndex = firstInvalid;
    return true;
  }

  save(): void {
    if (this.editorDisabled) {
      return;
    }
    this.saveError = null;
    if (this.showErrors()) {
      return;
    }
    this.uploadSub = this.upsertRecipeStore.upsertRecipe().subscribe({
      next: () => this.router.navigate(['']),
      error: (error: HttpErrorResponse) => this.handleSaveError(error)
    });
  }

  private handleSaveError(error: HttpErrorResponse): void {
    const errors: Record<string, string[]> | undefined = error.status === 400 ? error.error?.errors : undefined;
    if (errors) {
      const controls = { ...this.detailsForm.controls, category: this.categoryInput.control };
      for (const [field, control] of Object.entries(controls)) {
        if (errors[field]?.length) {
          control.setErrors({ server: true });
        }
      }
      if (errors['ingredients']?.length) {
        this.ingredientServerError = errors['ingredients'][0] === 'required'
          ? 'recipes.upsert.validation.ingredientsRequired' : 'recipes.upsert.validation.ingredientsInvalid';
      }
      if (errors['instructions']?.length) {
        this.instructionServerError = errors['instructions'][0] === 'required'
          ? 'recipes.upsert.validation.instructionsRequired' : 'recipes.upsert.validation.instructionsInvalid';
      }
      if (this.showErrors()) {
        return;
      }
    }
    this.saveError = error.status === 400 ? 'recipes.upsert.validation.invalidRecipe' : 'recipes.errors.failedSaveRecipe';
  }

  drop(event: CdkDragDrop<string[]>) {
    const instructions = [...this.recipe().instructions];
    moveItemInArray(instructions, event.previousIndex, event.currentIndex);
    this.upsertRecipeStore.setInstructions(instructions);
  }

  trackByFn(index: number) {
    return index;
  }

  addNewInstruction(): void {
    if (this.instructionLimitReached) {
      return;
    }
    if (this.instruction.invalid) {
      this.instruction.markAsTouched();
      return;
    }
    const instructions = [...this.recipe().instructions];
    instructions[this.editingInstruction ?? instructions.length] = this.instruction.value.trim();
    this.upsertRecipeStore.setInstructions(instructions);
    this.instructionServerError = null;
    this.cancelInstruction();
  }

  cancelInstruction(): void {
    this.editingInstruction = null;
    this.instruction.reset();
  }

  deleteInstruction(index: number): void {
    this.upsertRecipeStore.removeInstruction(index);
    this.instructionServerError = null;
  }

  editInstruction(index: number): void {
    this.editingInstruction = index;
    this.instruction.reset(this.recipe().instructions[index] ?? '');
  }

  addNewIngredient(): void {
    if (this.ingredient.invalid) {
      this.ingredient.markAllAsTouched();
      return;
    }
    const { name, quantity, unit } = this.ingredient.getRawValue();
    const ingredients = [...this.recipe().ingredients];
    ingredients[this.editingIngredient ?? ingredients.length] = {
      name: name.trim(), quantity: quantity.trim(), unit: unit?.trim() ?? ''
    };
    this.updateRecipeField('ingredients', ingredients);
    this.ingredientServerError = null;
    this.cancelIngredient();
  }

  cancelIngredient(): void {
    this.editingIngredient = null;
    this.ingredient.reset();
  }

  editIngredient(index: number): void {
    this.editingIngredient = index;
    this.ingredient.reset(this.recipe().ingredients[index]);
  }

  deleteIngredient(index: number): void {
    this.upsertRecipeStore.removeIngredient(index);
    this.ingredientServerError = null;
  }

  uploadedFile(event: File | null) {
    this.upsertRecipeStore.setPhotoFile(event);
  }

  selectedTag(event: MatAutocompleteSelectedEvent): void {
    this.upsertRecipeStore.addTag(event.option.viewValue);
    this.tagInput.nativeElement.value = '';
    this.tagCtrl.setValue(null);
  }

  addTag(event: MatChipInputEvent): void {
    const value = (event.value || '').trim();
    if (value) {
      this.upsertRecipeStore.addTag(value);
    }
    event.chipInput!.clear();
    this.tagCtrl.setValue(null);
  }

  removeTag(tag: string): void {
    this.upsertRecipeStore.removeTag(tag);
    this.announcer.announce(this.i18nService.translate('recipes.upsert.removedTag', { tag }));
  }
}
