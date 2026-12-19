import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { A2uiSurfaceComponent } from '../../../../../../src/app/features/chat/components/a2ui/a2ui-surface.component';
import { plan, quiz } from '../../../../../fixtures/a2ui';
import type { UiActionIntent } from '../../../../../../src/app/features/chat/models/chat.models';
function elements(root: Element): Element[] {
  return [
    root,
    ...Array.from(root.children).flatMap(elements),
    ...(root.shadowRoot
      ? Array.from(root.shadowRoot.children).flatMap(elements)
      : []),
  ];
}
async function find(
  root: Element,
  predicate: (e: Element) => boolean,
  label = 'A2UI component'
) {
  for (let i = 0; i < 80; i++) {
    const found = elements(root).find(predicate);
    if (found) return found;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`${label} did not render`);
}
function rgb(color: string, background?: number[]): number[] {
  if (!CSS.supports('color', color)) throw new Error(`Unsupported computed color: ${color}`);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas color conversion is unavailable');
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
  const channels = [red, green, blue];
  if (alpha === 255) return channels;
  if (!background) throw new Error(`A backing color is required for translucent color: ${color}`);
  return channels.map((channel, index) => channel * alpha / 255 + background[index] * (1 - alpha / 255));
}
function contrast(foreground: number[], background: number[], backing: number[], opacity: number): number {
  const luminance = (color: number[]) => color.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const visible = foreground.map((value, index) => value * opacity + backing[index] * (1 - opacity));
  const visibleBackground = background.map((value, index) => value * opacity + backing[index] * (1 - opacity));
  const values = [luminance(visible), luminance(visibleBackground)];
  return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
}
describe('Official A2UI renderer in Angular', () => {
  const wrappers: HTMLElement[] = [];
  afterEach(() => {
    for (const wrapper of wrappers.splice(0)) wrapper.remove();
  });
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [A2uiSurfaceComponent],
      providers: [provideZonelessChangeDetection()],
    })
  );
  it('renders a real checklist, resolves bound values and emits a typed action', async () => {
    const fixture = TestBed.createComponent(A2uiSurfaceComponent);
    fixture.componentRef.setInput('ui', structuredClone(plan));
    fixture.componentRef.setInput('messageId', 'assistant-message');
    fixture.detectChanges();
    const actions: UiActionIntent[] = [];
    fixture.componentInstance.action.subscribe((action) =>
      actions.push(action)
    );
    const host = fixture.nativeElement as HTMLElement;
    const checkbox = (await find(
      host,
      (e) => e instanceof HTMLInputElement && e.type === 'checkbox'
    )) as HTMLInputElement;
    checkbox.click();
    const button = (await find(
      host,
      (e) =>
        e instanceof HTMLButtonElement &&
        e.textContent?.includes('Save checklist') === true
    )) as HTMLButtonElement;
    button.click();
    expect(actions.at(-1)).toEqual({
      messageId: 'assistant-message',
      surfaceId: plan.surfaceId,
      actionId: 'save_progress',
      uiRevision: 0,
      values: { step_0: true },
    });
    const surface = fixture.componentInstance.vm.surface();
    fixture.componentRef.setInput('ui', structuredClone(plan));
    fixture.detectChanges();
    expect(fixture.componentInstance.vm.surface()).toBe(surface);
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    button.click();
    expect(actions.length).toBe(1);
  });
  it('renders quiz choices and rejects unsupported saved content with readable fallback', async () => {
    const fixture = TestBed.createComponent(A2uiSurfaceComponent);
    fixture.componentRef.setInput('ui', structuredClone(quiz));
    fixture.componentRef.setInput('messageId', 'quiz-message');
    fixture.detectChanges();
    await find(
      fixture.nativeElement,
      (e) =>
        (e.textContent?.includes('What does Angular inject?') ===
          true &&
          e.tagName === 'LABEL') ||
        e instanceof HTMLInputElement
    );
    const unsafe = { ...quiz, version: 'unsupported' as '1.0' };
    fixture.componentRef.setInput('ui', unsafe);
    fixture.componentRef.setInput('messageId', 'bad-message');
    fixture.detectChanges();
    expect(fixture.componentInstance.vm.error()).toBeTrue();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      "couldn't be displayed"
    );
  });
  for (const theme of [
    { name: 'light', surface: '#f7f8fa', backing: '#fff', foreground: '#202124', backgroundForeground: '#eee', scheme: 'dark' },
    { name: 'dark', surface: '#1c1b1f', backing: '#121212', foreground: '#e6e1e5', backgroundForeground: '#333', scheme: 'light' },
  ]) {
    for (const disabled of [false, true]) {
      it(`keeps checklist heading and description at 4.5:1 contrast in ${theme.name} mode${disabled ? ' while disabled' : ''}`, async () => {
        const ui = structuredClone(plan);
        const components: Record<string, unknown>[] = ui.messages[0].createSurface.components;
        components[0]['id'] = 'n7';
        components.push(
          { id: 'n8', component: 'Text', text: 'Outside card note' },
          { id: 'n9', component: 'Card', child: 'n7' }
        );
        components.unshift({ id: 'root', component: 'Column', children: ['n8', 'n9'] });

        const fixture = TestBed.createComponent(A2uiSurfaceComponent);
        const host = fixture.nativeElement as HTMLElement;
        const wrapper = document.createElement('div');
        host.parentElement!.insertBefore(wrapper, host);
        wrapper.appendChild(host);
        wrappers.push(wrapper);
        host.style.setProperty('--mat-sys-surface', theme.surface);
        host.style.setProperty('--mat-sys-on-surface', theme.foreground);
        // Reproduce the independent renderer color scheme disagreeing with the shell theme.
        wrapper.style.setProperty('--a2ui-color-on-background', theme.backgroundForeground);
        wrapper.style.colorScheme = theme.scheme;
        wrapper.style.color = theme.backgroundForeground;
        host.style.backgroundColor = theme.backing;
        fixture.componentRef.setInput('ui', ui);
        fixture.componentRef.setInput('messageId', 'contrast-message');
        fixture.componentRef.setInput('disabled', disabled);
        fixture.detectChanges();
        expect(fixture.componentInstance.vm.error()).withContext('The checklist fixture must pass application validation').toBeFalse();
        const heading = await find(host, (element) => element.classList.contains('a2ui-text') &&
          element.textContent?.trim() === plan.fallback, 'Checklist title');
        const description = await find(host, (element) => element.classList.contains('a2ui-text') &&
          element.textContent?.trim() === ui.messages[0].createSurface.dataModel.feedback, 'Checklist description');
        const card = await find(host, (element) => element.classList.contains('a2ui-card'), 'Checklist card');
        const backing = rgb(getComputedStyle(host).backgroundColor);
        const background = rgb(getComputedStyle(card).backgroundColor, backing);
        const opacity = Number(getComputedStyle(host.querySelector('.learning')!).opacity);
        for (const text of [heading, description]) {
          const ratio = contrast(rgb(getComputedStyle(text).color, background), background, backing, opacity);
          expect(ratio).withContext(`${text.tagName} contrast in ${theme.name} mode`).toBeGreaterThanOrEqual(4.5);
        }
        const button = await find(host, (element) => element instanceof HTMLButtonElement &&
          element.textContent?.includes('Save checklist') === true);
        const buttonLabel = elements(button).find((element) => element.classList.contains('a2ui-text'))!;
        expect(rgb(getComputedStyle(buttonLabel).color)).toEqual(rgb(getComputedStyle(button).color));
        expect(rgb(getComputedStyle(buttonLabel).color)).toEqual([255, 255, 255]);
        const outside = await find(host, (element) => element.classList.contains('a2ui-text') &&
          element.textContent?.trim() === 'Outside card note', 'Non-card text');
        expect(rgb(getComputedStyle(outside).color)).toEqual(rgb(getComputedStyle(wrapper).color));
      });
    }
  }
});
