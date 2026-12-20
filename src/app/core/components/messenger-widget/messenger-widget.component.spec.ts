import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { AccountService } from 'src/app/shared/services/account.service';
import { MessagingService } from 'src/app/shared/services/messaging.service';
import { SharedModule } from 'src/app/shared/shared.module';
import { MessengerWidgetComponent } from './messenger-widget.component';

describe('MessengerWidgetComponent on mobile', () => {
  let fixture: ComponentFixture<MessengerWidgetComponent>;
  let viewport: EventTarget & { height: number; width: number; offsetTop: number; offsetLeft: number };
  let widget: HTMLElement;
  let textarea: HTMLTextAreaElement;
  let send: HTMLButtonElement;

  beforeEach(() => {
    viewport = Object.assign(new EventTarget(), { height: 675, width: 320, offsetTop: 0, offsetLeft: 0 });
    spyOnProperty(window, 'visualViewport', 'get').and.returnValue(viewport as VisualViewport);
    const conversations = Array.from({ length: 20 }, (_, id) => ({ id: String(id) }));
    const messaging = {
      widgetOpen: signal(true),
      widgetPinned: () => false,
      widgetPosition: () => ({ x: 70, y: 30 }),
      handshake: () => ({}),
      recipientDraft: signal('Alex'),
      incomingRequests: () => [],
      loadingConversations: () => false,
      conversations: () => conversations,
      activeConversationId: () => conversations[0].id,
      activeConversation: () => conversations[0],
      resolveConversationPeer: () => 'Alex',
      loadingMessages: () => false,
      currentUserId: () => 'me',
      activeMessages: signal(Array.from({ length: 20 }, (_, id) => ({
        id: String(id), senderUserId: 'alex', content: 'Message ' + id,
      }))),
      messageDraft: signal(''),
      canWriteToRecipient: () => true,
      sendMessage: jasmine.createSpy('sendMessage'),
      messageAlerts: () => [],
    };
    TestBed.configureTestingModule({
      declarations: [MessengerWidgetComponent],
      imports: [SharedModule, NoopAnimationsModule],
      providers: [
        { provide: AccountService, useValue: { currentUser: () => ({}) } },
        { provide: MessagingService, useValue: messaging },
      ],
    });
    fixture = TestBed.createComponent(MessengerWidgetComponent);
    fixture.componentInstance.isSmallScreen.set(true);
    fixture.detectChanges();
    widget = fixture.nativeElement.querySelector('.m-widget');
    textarea = widget.querySelector('textarea')!;
    send = widget.querySelector('.m-compose button')!;
  });

  function changeViewport(type: 'resize' | 'scroll', dimensions: Partial<VisualViewport>): void {
    Object.assign(viewport, dimensions);
    viewport.dispatchEvent(new Event(type));
    fixture.detectChanges();
  }

  function expectComposerVisible(): void {
    for (const control of [textarea, send]) {
      const rect = control.getBoundingClientRect();
      expect(rect.height).toBeGreaterThan(0);
      expect(rect.top).toBeGreaterThanOrEqual(viewport.offsetTop);
      expect(rect.bottom).toBeLessThanOrEqual(viewport.offsetTop + viewport.height);
      expect(rect.left).toBeGreaterThanOrEqual(viewport.offsetLeft);
      expect(rect.right).toBeLessThanOrEqual(viewport.offsetLeft + viewport.width);
    }
  }

  it('keeps Send reachable with many conversations and a shrinking, panning keyboard viewport', () => {
    const sidebar = widget.querySelector('.m-sidebar')!;
    expect(sidebar.scrollHeight).toBeGreaterThan(sidebar.clientHeight);
    expectComposerVisible();
    textarea.focus();
    changeViewport('resize', { height: 335 });
    changeViewport('scroll', { offsetTop: 75 });
    expect(widget.getBoundingClientRect().top).toBe(75);
    expectComposerVisible();
    changeViewport('resize', { height: 155, width: 660 });
    expectComposerVisible();
    textarea.blur();
    changeViewport('resize', { height: 675, width: 320, offsetTop: 0 });
    expect(sidebar.clientHeight).toBeGreaterThan(0);
    expectComposerVisible();
  });

  it('sends a nonempty message once without taking focus away from the editor', () => {
    textarea.focus();
    changeViewport('resize', { height: 310 });
    expect(send.disabled).toBeTrue();
    textarea.value = 'Hello';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(send.disabled).toBeFalse();
    const press = new PointerEvent('pointerdown', { pointerType: 'touch', cancelable: true });
    send.dispatchEvent(press);
    expect(press.defaultPrevented).toBeTrue();
    send.click();
    expect(document.activeElement).toBe(textarea);
    const service = fixture.componentInstance.messagingService;
    expect(service.messageDraft()).toBe('Hello');
    expect(service.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('keeps the newest message in view as the keyboard opens', () => {
    const messages = widget.querySelector('.m-messages')!;
    const latest = messages.querySelector('.m-message:last-child')!;
    textarea.focus();
    for (const size of [{ height: 320, width: 375 }, { height: 155, width: 660 }]) {
      changeViewport('resize', size);
      const bounds = messages.getBoundingClientRect();
      expect(messages.scrollHeight).toBeGreaterThan(messages.clientHeight);
      expect(latest.getBoundingClientRect().top).toBeGreaterThanOrEqual(bounds.top);
      expect(latest.getBoundingClientRect().bottom).toBeLessThanOrEqual(bounds.bottom);
    }
  });

  it('stops applying mobile viewport changes when switching to desktop', () => {
    fixture.componentInstance.isSmallScreen.set(false);
    fixture.detectChanges();
    changeViewport('resize', { height: 280 });
    expect(widget.style.height).toBe('');
    expect(widget.style.top).toBe('');
    expect(widget.style.width).toBe('');
  });
});
