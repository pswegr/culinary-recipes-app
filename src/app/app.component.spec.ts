import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { CoreModule } from './core/core.module';
import { ThemeModeService } from './shared/services/theme-mode.service';
import { SharedModule } from './shared/shared.module';

describe('AppComponent', () => {
  const themeColor = document.createElement('meta');
  themeColor.name = 'theme-color';

  beforeEach(() => {
    spyOn(Storage.prototype, 'getItem').and.returnValue(null);
    spyOn(Storage.prototype, 'setItem');
    document.head.appendChild(themeColor);
    TestBed.configureTestingModule({
      declarations: [AppComponent],
      imports: [CoreModule, SharedModule, NoopAnimationsModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
  });

  afterEach(() => {
    themeColor.remove();
    document.documentElement.classList.remove('theme-dark', 'theme-light');
    document.body.classList.remove('theme-dark', 'theme-light');
  });

  it('keeps the document, overlays and browser color in sync with the resolved theme', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const theme = TestBed.inject(ThemeModeService);
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    function expectTheme(dark: boolean): void {
      fixture.detectChanges();
      for (const host of [document.documentElement, document.body, overlay]) {
        expect(host.classList.contains('theme-dark')).toBe(dark);
        expect(host.classList.contains('theme-light')).toBe(!dark);
      }
      expect(themeColor.content).toBe(dark ? '#171c19' : '#f8f7f3');
    }

    expectTheme(systemDark);
    theme.setMode(systemDark ? 'light' : 'dark');
    expectTheme(!systemDark);
    theme.setMode('system');
    expectTheme(systemDark);
  });
});
