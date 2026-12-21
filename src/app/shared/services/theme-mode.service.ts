import { BreakpointObserver } from '@angular/cdk/layout';
import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

export const THEME_MODES = ['system', 'light', 'dark'] as const;
export type ThemeMode = typeof THEME_MODES[number];
const THEME_STORAGE_KEY = 'app.theme';

@Injectable({
  providedIn: 'root'
})
export class ThemeModeService {
  private readonly preferredMode = signal<ThemeMode>(this.readMode());
  private readonly systemTheme = toSignal(
    inject(BreakpointObserver).observe('(prefers-color-scheme: dark)'),
    { requireSync: true }
  );

  readonly mode = this.preferredMode.asReadonly();
  readonly isDark = computed(() => {
    const mode = this.mode();
    return mode === 'system' ? this.systemTheme().matches : mode === 'dark';
  });

  setMode(mode: ThemeMode): void {
    this.preferredMode.set(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Keep the selection for this session when browser storage is unavailable.
    }
  }

  private readMode(): ThemeMode {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return THEME_MODES.find(mode => mode === saved) ?? 'system';
    } catch {
      return 'system';
    }
  }
}
