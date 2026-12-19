import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Subject, of } from 'rxjs';
import { FormControl, FormGroup } from '@angular/forms';
import { App } from '../../src/app/app';
import { ChatComposerComponent } from '../../src/app/features/chat/components/composer/chat-composer.component';
import { ChatConnectionService } from '../../src/app/features/chat/state/chat-connection.service';
import { conversation } from '../fixtures/chat';

describe('Chat journey', () => {
  let http: HttpTestingController;
  let connection = signal('connected');
  beforeEach(() => {
    connection = signal('connected');
    TestBed.configureTestingModule({ imports: [App], providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(),
      { provide: ChatConnectionService, useValue: { events: new Subject(), ready: new Subject(), status: connection,
        connect() {}, disconnect() {}, command$: () => of({ type: 'snapshot' }) } },
    ] }); http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('preserves composer Enter, Shift+Enter, composition and disabled send guards', () => {
    const fixture = TestBed.createComponent(ChatComposerComponent);
    const form = new FormGroup({ text: new FormControl('Explain Angular', { nonNullable: true }) });
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('enabled', true);
    fixture.detectChanges();
    const send = jasmine.createSpy('send');
    fixture.componentInstance.send.subscribe(send);
    const textarea: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    textarea.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBeTrue();
    expect(send).toHaveBeenCalledTimes(1);
    for (const options of [{ shiftKey: true }, { isComposing: true }]) {
      const newline = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...options });
      textarea.dispatchEvent(newline);
      expect(newline.defaultPrevented).toBeFalse();
    }
    expect(send).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('enabled', false);
    fixture.detectChanges();
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[type="submit"]');
    expect(button.disabled).toBeTrue();
    button.click();
    expect(send).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('enabled', true);
    fixture.detectChanges();
    button.click();
    expect(send).toHaveBeenCalledTimes(2);
  });
  it('preserves stop response type, intent and connected/stopping guards', () => {
    const fixture = TestBed.createComponent(ChatComposerComponent);
    fixture.componentRef.setInput('form', new FormGroup({ text: new FormControl('', { nonNullable: true }) }));
    fixture.componentRef.setInput('running', true);
    fixture.componentRef.setInput('connected', true);
    fixture.detectChanges();
    const stop = jasmine.createSpy('stop');
    const send = jasmine.createSpy('send');
    fixture.componentInstance.stop.subscribe(stop);
    fixture.componentInstance.send.subscribe(send);
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.type).toBe('button');
    button.click();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();
    fixture.componentRef.setInput('stopping', true);
    fixture.detectChanges();
    expect(button.disabled).toBeTrue();
    button.click();
    fixture.componentRef.setInput('stopping', false);
    fixture.componentRef.setInput('connected', false);
    fixture.detectChanges();
    expect(button.disabled).toBeTrue();
    button.click();
    expect(stop).toHaveBeenCalledTimes(1);
  });
  it('keeps conversation and composer identity across published light/dark families', () => {
    const previous = document.documentElement.getAttribute('data-ngx-theme');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    http.expectOne('/api/ai-chat/conversations').flush([]);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    Array.from(host.querySelectorAll('button')).find(button => button.textContent?.includes('Start a conversation'))!.click();
    http.expectOne('/api/ai-chat/conversations').flush(conversation);
    fixture.detectChanges();
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    textarea.value = 'Keep this draft';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const reference = document.createElement('span');
    reference.style.fontFamily = 'var(--ngx-font-body)';
    document.body.append(reference);
    try {
      for (const [theme, scheme, primary] of [
        ['neon', 'dark', '#27f5ef'], ['light', 'light', '#006b70'],
        ['amber', 'dark', '#ffb547'], ['amber-light', 'light', '#8a5200'],
      ]) {
        document.documentElement.setAttribute('data-ngx-theme', theme);
        fixture.detectChanges();
        const scope = getComputedStyle(host.querySelector('.ngx-design-system')!);
        expect(scope.colorScheme).toBe(scheme);
        expect(scope.getPropertyValue('--mat-sys-primary').trim()).toBe(primary);
        expect(scope.fontFamily).toBe(getComputedStyle(reference).fontFamily);
        expect(host.querySelector('textarea')).toBe(textarea);
        expect(textarea.value).toBe('Keep this draft');
        expect(host.querySelector('[role="log"]')?.getAttribute('aria-live')).toBe('polite');
        expect(host.querySelector('.chat__status[role="status"] ngx-inline-status')?.textContent).toBe('connected');
        expect(host.querySelector('button[type="submit"]')?.textContent).toContain('Send message');
      }
    } finally {
      reference.remove();
      fixture.destroy();
      if (previous === null) document.documentElement.removeAttribute('data-ngx-theme');
      else document.documentElement.setAttribute('data-ngx-theme', previous);
    }
  });
  it('keeps the original connection live region and disabled commands when disconnected', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    http.expectOne('/api/ai-chat/conversations').flush([]);
    connection.set('disconnected');
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const region = host.querySelector('.chat__status')!;
    expect(region.getAttribute('role')).toBe('status');
    expect(region.textContent).toBe('disconnected');
    expect(region.querySelector('[role="status"]')).toBeNull();
    const status = region.querySelector('ngx-inline-status')!;
    expect(status.getAttribute('data-tone')).toBe('warning');
    expect(status.hasAttribute('tabindex')).toBeFalse();
    expect(Array.from(host.querySelectorAll('button')).find(button => button.textContent?.includes('Start a conversation'))?.disabled).toBeTrue();
    expect(host.textContent).toContain('Reconnect');
    connection.set('sign-in-required');
    fixture.detectChanges();
    expect(host.querySelector('.chat__status')).toBe(region);
    expect(region.textContent).toBe('Sign in required');
    connection.set('connected');
    fixture.detectChanges();
    expect(host.querySelector('.chat__status')).toBe(region);
    expect(region.textContent).toBe('connected');
    expect(region.querySelector('ngx-inline-status')?.getAttribute('data-tone')).toBe('success');
    fixture.destroy();
  });
  it('renders an empty state, creates a conversation and provides a labeled composer', async () => {
    const fixture = TestBed.createComponent(App); fixture.detectChanges();
    http.expectOne('/api/ai-chat/conversations').flush([]); fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Start a conversation');
    const button = [...element.querySelectorAll('button')].find(item => item.textContent?.includes('Start a conversation'))!;
    button.click(); http.expectOne('/api/ai-chat/conversations').flush(conversation); fixture.detectChanges();
    expect(element.querySelector('textarea')).toBeTruthy();
    expect(element.textContent).toContain('Angular DI');
    fixture.destroy();
  });
  it('offers retry when conversation loading fails', () => {
    const fixture = TestBed.createComponent(App); fixture.detectChanges();
    http.expectOne('/api/ai-chat/conversations').flush({}, { status: 503, statusText: 'Unavailable' }); fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Could not load');
    [...element.querySelectorAll('button')].find(item => item.textContent?.includes('Retry loading'))!.click();
    http.expectOne('/api/ai-chat/conversations').flush([]); fixture.destroy();
  });
});
