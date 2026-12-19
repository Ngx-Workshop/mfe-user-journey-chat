import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ChatPageComponent } from './features/chat/pages/chat/chat-page.component';
@Component({
  selector: 'mfe-user-journey-chat',
  host: { class: 'ngx-learner-theme' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatPageComponent],
  template: `<div class="ngx-design-system"><ngx-chat-page /></div>`,
  styles: [`
    :host { display: block; min-width: 0; }
    .ngx-design-system {
      color: var(--ngx-color-text);
      background: var(--ngx-color-canvas);
      font-family: var(--ngx-font-body);
    }
  `],
})
export class App {}
export default App;
