import type { ReactNode } from 'react';
import { Icon } from '@/components/icons';
import type { UiKind } from '@/game/puzzles/ui_bug';
import css from './ui_bug.module.css';

/** Reads "--" until the app is alive, then runs up to its value. */
const Count = ({ to }: { to: number }) => <i className={css.count} style={{ '--to': to } as React.CSSProperties} />;
const BARS = [38, 62, 46, 80, 58, 100, 74];

/** What each piece shows. Chunky and few, so a piece is recognisable at the size of a thumb. */
export const FACES: Record<UiKind, (label: string, n: number) => ReactNode> = {
  header: (label, n) => (
    <>
      <Icon name="menu" size={20} />
      <b>{label}</b>
      <span className={css.badge}>
        <Icon name="user" size={16} />
        <Count to={n} />
      </span>
    </>
  ),
  photo: () => (
    <svg viewBox="0 0 60 44" preserveAspectRatio="xMidYMid slice" className={css.scene}>
      <path fill="#9fd3f7" d="M-40-40h140v124h-140z" />
      <path fill="#c9e8fb" d="M4 12h14v3h4v3H0v-3h4zM41 21h9v3h5v3H37v-3h4z" />
      <circle className={css.sun} cx="27" cy="13" r="7" fill="#ffd35e" />
      <path fill="#5b9bb0" d="M-40 34h34l16-15 13 12 15-16 21 20h41v49h-140z" />
      <path fill="#2f6b73" d="M-40 41h34l20-10 17 9 15-8 18 9h36v43h-140z" />
    </svg>
  ),
  price: (label) => (
    <>
      <i className={css.hole} />
      <b className={css.big}>{label}</b>
      <i className={css.line} />
    </>
  ),
  button: (label) => <b>{label}</b>,
  stars: () => [0, 1, 2, 3, 4].map((i) => <Icon key={i} name="star" size={20} className={css.star} />),
  tabs: () => (['search', 'heart', 'cart', 'user'] as const).map((name) => <Icon key={name} name={name} size={20} />),
  stat: (label, n) => (
    <>
      <small>{label}</small>
      <b className={css.big}>
        <Count to={n} />
      </b>
    </>
  ),
  dial: () => (
    <svg viewBox="0 0 40 40" className={css.ring}>
      <circle cx="20" cy="20" r="14" />
      <circle cx="20" cy="20" r="14" pathLength="100" />
    </svg>
  ),
  chart: (label) => (
    <>
      <small>{label}</small>
      <span className={css.bars}>
        {BARS.map((h, i) => (
          <i key={i} style={{ height: `${h}%`, '--i': i } as React.CSSProperties} />
        ))}
      </span>
    </>
  ),
  list: (label) => (
    <>
      <small>{label}</small>
      {[88, 64, 78, 52].map((w, i) => (
        <span key={i} className={css.row} style={{ '--i': i } as React.CSSProperties}>
          <i>
            <Icon name="check" size={16} />
          </i>
          <i className={css.line} style={{ width: `${w}%` }} />
        </span>
      ))}
    </>
  ),
  avatar: () => (
    <svg viewBox="0 0 24 24" className={css.portrait} shapeRendering="crispEdges">
      <path d="M8 4h8v2h2v7h-2v2H8v-2H6V6h2zM5 17h14v2h2v5H3v-5h2z" />
    </svg>
  ),
  name: (label) => (
    <>
      <b>{label}</b>
      <i className={css.line} style={{ width: '88%' }} />
      <i className={css.line} style={{ width: '56%' }} />
    </>
  ),
  bubble: (label) => <b className={css.said}>{label}</b>,
  field: (label) => <span className={css.typed}>{label}</span>,
};
