'use client';
import { useEffect, useMemo, useRef } from 'react';
import { composeFile } from '@/game/engine/project';
import type { Contract } from '@/game/types';
import { prefersReducedMotion } from '@/lib/motion';
import { COMPACT, useMedia } from '@/lib/use-media';
import { isFixed, useGame } from '@/stores/game';
import { BugSection } from './bug-section';
import { CodeLines } from './code-lines';
import css from './editor.module.css';

/** One file of the client's project. Broken blocks are repaired right here in the code. */
export function Editor({ contract }: { contract: Contract }) {
  const fileIndex = useGame((s) => Math.min(s.fileIndex, contract.files.length - 1));
  const pending = useGame((s) => s.pending);
  const compact = useMedia(COMPACT);
  const scroller = useRef<HTMLDivElement>(null);
  const file = contract.files[fileIndex]!;
  const mine = contract.bugs.filter((b) => b.fileIndex === fileIndex);
  // The layout depends on which bugs are known, not on their state.
  const shape = `${contract.seed}:${fileIndex}:${mine.map((b) => b.index).join()}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sections = useMemo(() => composeFile(contract, file, mine), [shape]);

  /** Longest line in characters: short files get bigger type on small screens. */
  const cols = useMemo(() => {
    const longest = Math.max(...sections.flatMap((s) => (s.kind === 'clean' ? s.lines : [...s.code.before, ...s.code.after])).map((l) => l.length));
    return contract.kind === 'tutorial' ? 62.6 : Math.min(62.6, Math.max(42, longest + 3));
  }, [sections, contract.kind]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0, behavior: 'instant' });
    if (!prefersReducedMotion()) scroller.current?.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 170, easing: 'cubic-bezier(.22,1,.36,1)' });
  }, [contract.seed, fileIndex]);

  let line = 1;
  return (
    <div ref={scroller} className={css.editor} tabIndex={-1} data-editor data-first={contract.kind === 'tutorial' || undefined}>
      <div className={css.code} style={{ '--cols': cols } as React.CSSProperties}>
        {sections.map((section) => {
          const first = line;
          if (section.kind === 'clean') {
            // eslint-disable-next-line react-hooks/immutability -- a running total inside one render
            line += section.lines.length + 1;
            return (
              <div key={section.key}>
                <CodeLines lines={section.lines} first={first} />
                <div className={css.gap} />
              </div>
            );
          }
          const bug = mine.find((b) => b.index === section.bug.index)!;
          line += (isFixed({ pending }, contract, bug) ? section.code.after : section.code.before).length + 1;
          return (
            // Not `shape`: a bug that surfaces in this file must not rebuild the puzzle in the player's hands.
            <div key={`${contract.seed}:${fileIndex}:${section.key}`}>
              <BugSection contract={contract} bug={bug} code={section.code} first={first} compact={compact} />
              <div className={css.gap} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
