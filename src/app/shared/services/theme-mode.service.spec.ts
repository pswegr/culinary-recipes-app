import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';

import { ThemeModeService } from './theme-mode.service';

describe('ThemeModeService', () => {
  let system: BehaviorSubject<{ matches: boolean }>;

  beforeEach(() => {
    system = new BehaviorSubject<{ matches: boolean }>({ matches: true });
    const observe = jasmine.createSpy('observe').and.returnValue(system);
    TestBed.configureTestingModule({
      providers: [{ provide: BreakpointObserver, useValue: { observe } }]
    });
    localStorage.removeItem('app.theme');
  });

  afterEach(() => localStorage.removeItem('app.theme'));

  it('follows the system by default without saving the resolved color scheme', () => {
    const service = TestBed.inject(ThemeModeService);
    expect(TestBed.inject(BreakpointObserver).observe).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
    expect(service.mode()).toBe('system');
    expect(service.isDark()).toBeTrue();

    system.next({ matches: false });
    expect(service.isDark()).toBeFalse();
    expect(localStorage.getItem('app.theme')).toBeNull();
  });

  it('honors a saved override and resumes the current system theme when selected', () => {
    localStorage.setItem('app.theme', 'light');
    const service = TestBed.inject(ThemeModeService);
    expect(service.isDark()).toBeFalse();

    service.setMode('dark');
    system.next({ matches: false });
    expect(service.isDark()).toBeTrue();
    expect(localStorage.getItem('app.theme')).toBe('dark');

    service.setMode('system');
    expect(service.isDark()).toBeFalse();
    expect(localStorage.getItem('app.theme')).toBe('system');
    system.next({ matches: true });
    expect(service.isDark()).toBeTrue();
  });

  it('ignores an unknown saved mode', () => {
    localStorage.setItem('app.theme', 'invalid');
    expect(TestBed.inject(ThemeModeService).mode()).toBe('system');
  });

  it('allows changes for this session when storage is blocked', () => {
    spyOn(Storage.prototype, 'getItem').and.throwError('Storage blocked');
    spyOn(Storage.prototype, 'setItem').and.throwError('Storage blocked');
    const service = TestBed.inject(ThemeModeService);
    expect(service.mode()).toBe('system');
    service.setMode('light');
    expect(service.isDark()).toBeFalse();
  });
});
