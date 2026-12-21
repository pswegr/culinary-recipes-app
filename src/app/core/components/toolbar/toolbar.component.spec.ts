import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatMenuHarness } from '@angular/material/menu/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AccountService } from 'src/app/shared/services/account.service';
import { I18nService } from 'src/app/shared/services/i18n.service';
import { MessagingService } from 'src/app/shared/services/messaging.service';
import { NotificationService } from 'src/app/shared/services/notification.service';
import { RecipesService } from 'src/app/shared/services/recipes.service';
import { ThemeModeService } from 'src/app/shared/services/theme-mode.service';
import { SharedModule } from 'src/app/shared/shared.module';

import { ToolbarComponent } from './toolbar.component';

describe('ToolbarComponent', () => {
  let component: ToolbarComponent;
  let fixture: ComponentFixture<ToolbarComponent>;

  beforeEach(() => {
    spyOn(Storage.prototype, 'setItem');
    TestBed.configureTestingModule({
      declarations: [ToolbarComponent],
      imports: [SharedModule, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: AccountService, useValue: { currentUser: () => null } },
        { provide: MessagingService, useValue: {} },
        { provide: NotificationService, useValue: { unreadCount: () => 0, isLoading: () => false, notifications: () => [] } },
        { provide: RecipesService, useValue: { getCategories: () => of([]) } }
      ]
    });
    TestBed.inject(I18nService).setLanguage('en');
    fixture = TestBed.createComponent(ToolbarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shares the selected theme between desktop and mobile menus', async () => {
    const theme = TestBed.inject(ThemeModeService);
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const desktop = await loader.getHarness(MatMenuHarness.with({ selector: '[aria-label^="Theme"]' }));
    const mobile = await loader.getHarness(MatMenuHarness.with({ selector: '.r-mobile-actions-btn' }));

    await desktop.clickItem({ text: /Dark/ });
    expect(theme.mode()).toBe('dark');

    await mobile.clickItem({ text: /Theme/ }, { text: /Light/ });
    expect(theme.mode()).toBe('light');

    await desktop.open();
    const [checked] = await desktop.getItems({ selector: '[role="menuitemradio"][aria-checked="true"]' });
    expect(await checked.getText()).toContain('Light');
    await desktop.clickItem({ text: /System/ });
    expect(theme.mode()).toBe('system');
  });
});
