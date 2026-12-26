export type TokenKind = 'keyword' | 'string' | 'number' | 'fn' | 'type' | 'prop' | 'punct' | 'comment' | 'text' | 'junk';
export interface Token {
  kind: TokenKind;
  text: string;
  /** Column of the first character. */
  col: number;
}
const KEYWORDS = new Set(
  ('import export from const let var function return if else for of in while do break continue new class extends type interface async await ' +
    'throw try catch finally switch case default null undefined true false private public static this typeof void as').split(' '),
);
// Order matters: comments and strings swallow everything inside them. Unterminated strings run to the end
// of the line, which is exactly how a missing quote looks in a real editor.
const PATTERN = /(\/\/.*|\/\*.*?\*\/|\/\*.*$|^\s?\*.*$)|('(?:[^'\\]|\\.)*'?|"(?:[^"\\]|\\.)*"?|`(?:[^`\\]|\\.)*`?)|(\b\d[\d_.]*\b)|([A-Za-z_$][\w$]*)|(\s+)|([{}()[\];,.:?!<>=+\-*/%&|^~@#]+?)|(.)/g;

/** Just enough highlighting for the game's own snippets. */
export function tokenize(line: string): Token[] {
  const out: Token[] = [];
  for (const m of line.matchAll(PATTERN)) {
    const text = m[0];
    const col = m.index;
    let kind: TokenKind = 'text';
    if (m[1]) kind = 'comment';
    else if (m[2]) kind = 'string';
    else if (m[3]) kind = 'number';
    else if (m[4]) {
      if (KEYWORDS.has(text)) kind = 'keyword';
      else if (line[col + text.length] === '(') kind = 'fn';
      else if (/^[A-Z][a-z]/.test(text)) kind = 'type';
      else if (line[col - 1] === '.') kind = 'prop';
    } else if (m[6]) kind = 'punct';
    else if (m[7]) kind = 'junk';
    const prev = out[out.length - 1];
    // Merge neighbours of the same kind to keep the DOM small, but keep brackets separate for the syntax game.
    if (prev && prev.kind === kind && kind === 'text') prev.text += text;
    else out.push({ kind, text, col });
  }
  return out;
}
