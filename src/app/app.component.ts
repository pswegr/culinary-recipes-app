import { Component, DOCUMENT, Inject, effect } from '@angular/core';
import { ThemeModeService } from './shared/services/theme-mode.service';
import { OverlayContainer } from '@angular/cdk/overlay';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.scss'],
    standalone: false
})
export class AppComponent {
  private readonly themeColors = {
    dark: '#171c19',
    light: '#f8f7f3'
  };

  constructor(
    @Inject(DOCUMENT) private readonly document: Document,
    private readonly overlay: OverlayContainer,
    themeModeService: ThemeModeService
  ) {
    effect(() => this.applyTheme(themeModeService.isDark()));
  }

  private applyTheme(isDarkMode: boolean): void {
    const themeColor = isDarkMode ? this.themeColors.dark : this.themeColors.light;

    for (const host of [this.document.documentElement, this.document.body, this.overlay.getContainerElement()]) {
      host.classList.toggle('theme-dark', isDarkMode);
      host.classList.toggle('theme-light', !isDarkMode);
    }
    this.document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', themeColor);
  }
}
