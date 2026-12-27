'use client';
import { useEffect, useRef } from 'react';
import { audio } from '@/lib/audio';
import { useFocus } from '@/lib/use-focus';
import css from './sheet.module.css';

/** A screen laid over the room or the code. The top bar stays visible, so money is always in view. */
export function Sheet({ title, aside, onClose, children, className = '' }: { title: string; aside?: React.ReactNode; onClose: () => void; children: React.ReactNode; className?: string }) {
  const el = useRef<HTMLElement>(null);
  useFocus(el);
  useEffect(() => {
    audio.sfx('panel_open');
    return () => audio.sfx('panel_close');
  }, []);
  return (
    <section ref={el} role="dialog" aria-label={title} tabIndex={-1} className={css.sheet} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onClose())}>
      <header className={css.head}>
        <h1 className="hud">{title}</h1>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">{aside}</div>
        <button type="button" className="keycap keycap-dark keycap-sm" onClick={onClose} aria-label="Close">esc</button>
      </header>
      <div className={`${css.body} ${className}`}>{children}</div>
    </section>
  );
}
