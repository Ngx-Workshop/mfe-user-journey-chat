import { Pipe, PipeTransform } from '@angular/core';

export interface AssistantTextToken {
  kind: 'text' | 'strong' | 'em' | 'code';
  text: string;
}

@Pipe({ name: 'assistantText' })
export class AssistantTextPipe implements PipeTransform {
  transform(text: string): AssistantTextToken[] {
    const tokens: AssistantTextToken[] = [];
    const pattern = /\\([\\`*_])|`([^`\n]+)`|(?<!\*)\*\*(?!\*)([^\n]+?)\*\*(?!\*)|(?<![\w_])__(?!_)([^\n]+?)__(?![\w_])|(?<!\*)\*([^*\n]+)\*(?!\*)|(?<![\w_])_([^_\n]+)_(?![\w_])/g;
    let offset = 0;
    for (const match of text.matchAll(pattern)) {
      if (match.index > offset) tokens.push({ kind: 'text', text: text.slice(offset, match.index) });
      if (match[1] !== undefined) tokens.push({ kind: 'text', text: match[1] });
      else if (match[2] !== undefined) tokens.push({ kind: 'code', text: match[2] });
      else if (match[3] !== undefined || match[4] !== undefined) {
        tokens.push({ kind: 'strong', text: match[3] ?? match[4] });
      } else tokens.push({ kind: 'em', text: match[5] ?? match[6] });
      offset = match.index + match[0].length;
    }
    if (offset < text.length) tokens.push({ kind: 'text', text: text.slice(offset) });
    return tokens;
  }
}
