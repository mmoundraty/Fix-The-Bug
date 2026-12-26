import { memo } from 'react';
import { type Token, tokenize } from '@/game/code/tokenize';
import css from './editor.module.css';

export const TokenSpan = ({ token }: { token: Token }) => <span className={css[token.kind]}>{token.text}</span>;

/** Source lines with highlighting. `first` numbers them; without it there is no gutter. */
export const CodeLines = memo(function CodeLines({ lines, first }: { lines: readonly string[]; first?: number }) {
  return lines.map((text, i) => (
    <div key={i} className={css.line} data-line={i} data-n={first === undefined ? undefined : first + i} style={{ '--i': i } as React.CSSProperties}>
      <code>{text ? tokenize(text).map((t) => <TokenSpan key={t.col} token={t} />) : '\u200b'}</code>
    </div>
  ));
});
