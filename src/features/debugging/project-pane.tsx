'use client';
import { Icon } from '@/components/icons';
import { Heads } from '@/features/agents/at-work';
import { contractInfo } from '@/game/engine/project';
import type { Contract } from '@/game/types';
import { activeContracts, isFixed, openContract, openFile, shownHealth, useGame } from '@/stores/game';
import { goToBug, nextBug } from './flow';
import css from './panes.module.css';

/** Client, files and how clean each one is. */
export function ProjectPane({ contract }: { contract: Contract }) {
  const pending = useGame((s) => s.pending);
  const fileIndex = useGame((s) => s.fileIndex);
  const openBug = useGame((s) => s.openBug);
  const snap = useGame((s) => s.snap);
  const info = contractInfo(contract);
  const active = activeContracts({ snap });
  return (
    <aside className={css.project} aria-label="Project">
      {active.length > 1 && (
        <nav className={css.switch} aria-label="Open contracts">
          {active.map((c, i) => (
            <button key={c.id} type="button" aria-current={c.id === contract.id} onClick={() => openContract(c.id)} title={contractInfo(c).name}>
              <span className="hud">{i + 1}</span>
              <i style={{ height: `${shownHealth({ pending, partial: null }, c) * 100}%` }} />
            </button>
          ))}
        </nav>
      )}
      <div className={css.client}>
        <h2 className="hud text-[17px] leading-tight text-ink">{info.name}</h2>
        <p className="mt-1 text-[13px] text-ink-3">{info.client}</p>
      </div>
      <ul className={css.files}>
        {contract.files.map((file) => {
          const bugs = contract.bugs.filter((b) => b.fileIndex === file.index);
          const left = bugs.filter((b) => !isFixed({ pending }, contract, b));
          const clean = left.length === 0;
          const [name, ...folder] = file.path.split('/').reverse();
          return (
            <li key={file.index}>
              <button
                type="button"
                className={css.file}
                data-clean={clean || undefined}
                aria-current={file.index === fileIndex}
                aria-label={`${file.path}, ${clean ? 'clean' : `${left.length} to fix`}`}
                onClick={() => {
                  // Already there, with something in hand.
                  if (file.index === fileIndex && openBug !== null) return;
                  openFile(file.index);
                  const next = nextBug(contract, { fileIndex: file.index, index: -1 });
                  if (next?.fileIndex === file.index) goToBug(contract, next);
                }}
              >
                <Icon name={clean ? 'file_clean' : 'file'} size={16} />
                <span className="min-w-0 flex-1 truncate">
                  {folder.length > 0 && <small>{folder.reverse().join('/')}/</small>}
                  {name}
                </span>
                <Heads contractId={contract.id} bugIds={left.map((b) => b.id)} />
                <span className={css.pips} aria-hidden>
                  {bugs.map((b) => <i key={b.index} data-fixed={isFixed({ pending }, contract, b) || undefined} />)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
