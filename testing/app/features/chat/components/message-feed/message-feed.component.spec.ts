import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MessageFeedComponent } from '../../../../../../src/app/features/chat/components/message-feed/message-feed.component';
import type { ChatMessageDto } from '../../../../../../src/app/features/chat/models/chat.models';

describe('Chat prose rendering', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [MessageFeedComponent],
    providers: [provideZonelessChangeDetection()],
  }));

  function message(role: ChatMessageDto['role'], text: string): ChatMessageDto {
    return { id: role, role, status: 'streaming', createdAt: '2026-12-18T12:00:00Z', parts: [{ kind: 'text', text }] };
  }

  it('renders assistant emphasis while keeping user messages and HTML literal', () => {
    const fixture = TestBed.createComponent(MessageFeedComponent);
    const text = 'Use **providers**, *services* and `inject()`.\n<img src=x onerror=alert(1)>';
    fixture.componentRef.setInput('messages', [message('assistant', text), message('user', text)]);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const log = host.querySelector('[role="log"]')!;
    expect(log.getAttribute('aria-live')).toBe('polite');
    expect(host.querySelector('[role="status"]')?.textContent).toBe('Responding…');
    const prose = host.querySelectorAll('.feed__text');
    expect(prose[0].querySelector('strong')?.textContent).toBe('providers');
    expect(prose[0].querySelector('em')?.textContent).toBe('services');
    expect(prose[0].querySelector('code')?.textContent).toBe('inject()');
    expect(prose[0].textContent).toBe('Use providers, services and inject().\n<img src=x onerror=alert(1)>');
    expect(host.querySelector('img')).toBeNull();
    expect(prose[1].textContent).toBe(text);
    expect(prose[1].querySelector('strong')).toBeNull();
  });

  it('updates incomplete streamed emphasis when the closing delimiter arrives', () => {
    const fixture = TestBed.createComponent(MessageFeedComponent);
    fixture.componentRef.setInput('messages', [message('assistant', 'Use **providers')]);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const article = host.querySelector('article');
    const log = host.querySelector('[role="log"]')!;
    expect(host.querySelector('.feed__text')?.textContent).toBe('Use **providers');
    fixture.componentRef.setInput('messages', [message('assistant', 'Use **providers**')]);
    fixture.detectChanges();
    expect(host.querySelector('.feed__text strong')?.textContent).toBe('providers');
    fixture.componentRef.setInput('messages', [{ ...message('assistant', 'Use **providers**'), status: 'completed' }]);
    fixture.detectChanges();
    expect(host.querySelector('article')).toBe(article);
    expect(host.querySelector('[role="log"]')).toBe(log);
    expect(host.querySelector('[role="status"]')).toBeNull();
  });
});
