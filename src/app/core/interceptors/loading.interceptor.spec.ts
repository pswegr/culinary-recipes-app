import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AccountService } from 'src/app/shared/services/account.service';
import { AlertService } from 'src/app/shared/services/alert.service';
import { I18nService } from 'src/app/shared/services/i18n.service';
import { LoadingService } from 'src/app/shared/services/loading.service';
import { RecipesService } from 'src/app/shared/services/recipes.service';
import { environment } from 'src/environments/environment';
import { LoadingInterceptor } from './loading.interceptor';

describe('LoadingInterceptor', () => {
  let http: HttpTestingController;
  let recipes: RecipesService;
  let alert: jasmine.SpyObj<AlertService>;
  let account: jasmine.SpyObj<AccountService>;
  let router: jasmine.SpyObj<Router>;
  const upsertUrl = environment.apiUrl + 'Recipes/UpsertWithImage';

  beforeEach(() => {
    spyOn(console, 'error');
    alert = jasmine.createSpyObj('AlertService', ['openSnackBar']);
    account = jasmine.createSpyObj('AccountService', ['logout']);
    router = jasmine.createSpyObj('Router', ['navigateByUrl'], { url: '/upsert' });
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: HTTP_INTERCEPTORS, useClass: LoadingInterceptor, multi: true },
        { provide: AlertService, useValue: alert },
        { provide: AccountService, useValue: account },
        { provide: Router, useValue: router },
        { provide: I18nService, useValue: { translate: (key: string) => key } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    recipes = TestBed.inject(RecipesService);
  });

  afterEach(() => http.verify());

  it('passes recipe validation errors to the editor without a duplicate snackbar', () => {
    const loading = TestBed.inject(LoadingService);
    const error = jasmine.createSpy('error');
    const body = { errors: { title: ['Title is required'] } };
    recipes.upsertRecipe(new FormData()).subscribe({ error });
    expect(loading.loadingSubject.value).toBeTrue();
    http.expectOne(upsertUrl).flush(body, { status: 400, statusText: 'Bad Request' });

    expect(error).toHaveBeenCalledWith(jasmine.objectContaining({ status: 400, error: body }));
    expect(alert.openSnackBar).not.toHaveBeenCalled();
    expect(loading.loadingSubject.value).toBeFalse();
  });

  it('keeps global unauthorized handling for recipe saves', () => {
    recipes.upsertRecipe(new FormData()).subscribe({ error: () => {} });
    http.expectOne(upsertUrl).flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(alert.openSnackBar).toHaveBeenCalledWith('http.unauthorized', 'http.closeAction');
    expect(account.logout).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/account/login?returnUrl=/upsert');
  });

  it('shows the usual error snackbar for other recipe requests', () => {
    recipes.getCategories().subscribe({ error: () => {} });
    http.expectOne(environment.apiUrl + 'Recipes/Categories')
      .flush({ message: 'Unavailable' }, { status: 503, statusText: 'Service Unavailable' });

    expect(alert.openSnackBar).toHaveBeenCalledWith('Unavailable', 'http.closeAction');
  });
});
