import { DOCUMENT } from '@angular/common';
import { Component, HostBinding, HostListener, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { shareReplay } from 'rxjs';
import { NotificationModel } from 'src/app/shared/models/notification.model';
import { AccountService } from 'src/app/shared/services/account.service';
import { MessagingService } from 'src/app/shared/services/messaging.service';
import { NotificationService } from 'src/app/shared/services/notification.service';
import { RecipesService } from 'src/app/shared/services/recipes.service';
import { I18nService } from 'src/app/shared/services/i18n.service';
import { THEME_MODES, ThemeModeService } from 'src/app/shared/services/theme-mode.service';

@Component({
    selector: 'app-toolbar',
    templateUrl: './toolbar.component.html',
    styleUrls: ['./toolbar.component.scss'],
    standalone: false
})
export class ToolbarComponent implements OnInit {
  @HostBinding('class.r-scrolled') isScrolled = false;

  private readonly document = inject(DOCUMENT);
  private readonly recipesService = inject(RecipesService);
  private readonly router = inject(Router);

  readonly accountService = inject(AccountService);
  readonly notificationService = inject(NotificationService);
  readonly messagingService = inject(MessagingService);
  readonly i18nService = inject(I18nService);
  readonly theme = inject(ThemeModeService);

  readonly categories$ = this.recipesService.getCategories().pipe(shareReplay(1));
  readonly languageOptions = this.i18nService.supportedLanguages;
  readonly themeModes = THEME_MODES;
  readonly themeIcons = { system: 'brightness_auto', light: 'light_mode', dark: 'dark_mode' };
  isMobileActionsMenuOpen = false;

  ngOnInit(): void {
    this.updateScrolledState();
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    this.updateScrolledState();
  }

  navigateToCategory(category: string): void {
    this.router.navigateByUrl(`recipes?category=${category}`);
  }

  hasRoute(route: string): boolean {
    return this.router.url.includes(route);
  }

  openMessenger(): void {
    this.messagingService.openWidget();
  }

  loadNotifications(): void {
    void this.notificationService.loadNotifications(false, 50);
  }

  onMobileActionsMenuOpened(): void {
    this.isMobileActionsMenuOpen = true;
  }

  onMobileActionsMenuClosed(): void {
    this.isMobileActionsMenuOpen = false;
  }

  onLanguageChanged(languageCode: string): void {
    this.i18nService.setLanguage(languageCode);
  }

  markAsRead(notification: NotificationModel): void {
    if (notification.isRead) {
      return;
    }

    void this.notificationService.markAsRead(notification.id);
  }

  openNotification(notification: NotificationModel): void {
    void this.notificationService.markAsRead(notification.id);
    void this.messagingService.openFromNotification(notification);
  }

  notificationLabel(notification: NotificationModel): string {
    return this.messagingService.formatNotificationLabel(notification);
  }

  trackByNotification(index: number, notification: NotificationModel): string {
    return notification.id;
  }

  private updateScrolledState(): void {
    const scrollTop = this.document.defaultView?.scrollY ?? this.document.documentElement.scrollTop;
    this.isScrolled = scrollTop > 0;
  }
}
