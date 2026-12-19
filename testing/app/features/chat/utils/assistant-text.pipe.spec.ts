import { AssistantTextPipe } from '../../../../../src/app/features/chat/utils/assistant-text.pipe';

describe('Assistant text emphasis', () => {
  const pipe = new AssistantTextPipe();

  it('formats bold, italic and inline code without changing surrounding whitespace', () => {
    expect(pipe.transform('Try **providers** and *injection*.\n`**literal**`')).toEqual([
      { kind: 'text', text: 'Try ' },
      { kind: 'strong', text: 'providers' },
      { kind: 'text', text: ' and ' },
      { kind: 'em', text: 'injection' },
      { kind: 'text', text: '.\n' },
      { kind: 'code', text: '**literal**' },
    ]);
    expect(pipe.transform('__bold__ _italic_')).toEqual([
      { kind: 'strong', text: 'bold' },
      { kind: 'text', text: ' ' },
      { kind: 'em', text: 'italic' },
    ]);
  });

  it('keeps HTML and links as text rather than generating executable markup', () => {
    const text = '<img src=x onerror=alert(1)> [click](javascript:alert(1))';
    expect(pipe.transform(text)).toEqual([{ kind: 'text', text }]);
    expect(pipe.transform('**<script>alert(1)</script>**')).toEqual([
      { kind: 'strong', text: '<script>alert(1)</script>' },
    ]);
  });

  it('preserves incomplete streamed emphasis, identifiers and escaped delimiters', () => {
    expect(pipe.transform('A **partial')).toEqual([{ kind: 'text', text: 'A **partial' }]);
    expect(pipe.transform('A **partial*')).toEqual([{ kind: 'text', text: 'A **partial*' }]);
    expect(pipe.transform('step_one_two')).toEqual([{ kind: 'text', text: 'step_one_two' }]);
    expect(pipe.transform('\\*literal\\*')).toEqual([
      { kind: 'text', text: '*' },
      { kind: 'text', text: 'literal' },
      { kind: 'text', text: '*' },
    ]);
    expect(pipe.transform('A **complete**')).toEqual([
      { kind: 'text', text: 'A ' },
      { kind: 'strong', text: 'complete' },
    ]);
    expect(pipe.transform('')).toEqual([]);
  });
});
