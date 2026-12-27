'use client';
import { useEffect, useRef, useState } from 'react';
import { audio } from '@/lib/audio';
import { plural } from '@/lib/format';
import { CommandError, authenticate, signOutAndReload, useGame } from '@/stores/game';
import css from './settings.module.css';

/** Guests can attach an email to what they have, or leave it behind for an older save. */
export function AccountForm({ focus }: { focus: boolean }) {
  const account = useGame((s) => s.account);
  const delivered = useGame((s) => s.snap.player.stats.contracts);
  const [wanted, setMode] = useState<'sign_up' | 'sign_in'>(focus ? 'sign_in' : 'sign_up');
  const signedOut = useGame((s) => s.signedOut);
  // There is no company left in this browser to attach an email to.
  const mode = signedOut ? 'sign_in' : wanted;
  const [state, setState] = useState<'idle' | 'busy' | 'confirm'>('idle');
  const [error, setError] = useState<string | null>(null);
  const el = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focus) el.current?.querySelector('input')?.focus();
  }, [focus]);

  if (account && !account.isGuest && !signedOut)
    return (
      <section ref={el}>
        <h2 className="hud">Your save</h2>
        <p>Saved to <b>{account.email}</b>. Sign in with it anywhere to carry on.</p>
        <button type="button" className="keycap keycap-dark" onClick={() => void signOutAndReload()}>Sign out</button>
      </section>
    );

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState('busy');
    setError(null);
    try {
      const { confirmEmail } = await authenticate(mode, String(form.get('email')), String(form.get('password')));
      audio.sfx('stamp');
      setState(confirmEmail ? 'confirm' : 'idle');
    } catch (problem) {
      setError(problem instanceof CommandError ? problem.message : 'That did not work. Try again.');
      audio.sfx('error');
      setState('idle');
    }
  };
  const signUp = mode === 'sign_up';
  return (
    <section ref={el}>
      <h2 className="hud">{signUp ? 'Keep this company safe' : 'Sign in'}</h2>
      {state === 'confirm' ? (
        <p role="status">Almost there. Open the link in the email we just sent you.</p>
      ) : (
        <>
          <p>{signUp ? 'Right now it only exists in this browser. Add an email and it follows you anywhere.' : !signedOut ? 'Pick up a company you saved before.' : account?.isGuest ? 'This browser lost the key to your company, and without an email there is no spare. Start a new one, or sign in to one you saved.' : 'You have been signed out. Your company is safe, sign in to get back to it.'}</p>
          {!signUp && !focus && delivered > 0 && <p className={css.careful}>The company you are running now has {plural(delivered, 'delivered contract')} and no email yet. Signing in elsewhere leaves it behind.</p>}
          <form key={mode} onSubmit={submit} className={css.form}>
            <label>Email<input type="email" name="email" required maxLength={200} autoComplete="email" /></label>
            <label>Password<input type="password" name="password" required minLength={8} maxLength={200} autoComplete={signUp ? 'new-password' : 'current-password'} /></label>
            {signUp && <small>At least 8 characters. The email is only used for signing in.</small>}
            {error && <p role="alert" className={css.error}>{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="keycap keycap-fix" disabled={state === 'busy'}>{signUp ? 'Save my company' : 'Sign in'}</button>
              {!signedOut ? <button type="button" className="keycap keycap-dark" onClick={() => (setError(null), setMode(signUp ? 'sign_in' : 'sign_up'))}>{signUp ? 'I already have one' : 'Back'}</button>
                : account?.isGuest && <button type="button" className="keycap keycap-dark" onClick={() => location.reload()}>Start a new company</button>}
            </div>
          </form>
        </>
      )}
    </section>
  );
}
