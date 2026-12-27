'use client';

/** Something in the game threw. What the player did is on the server, so starting over from there is safe. */
export default function Crashed() {
  return (
    <main className="grid h-dvh place-content-center justify-items-center gap-4 bg-void p-6 text-center">
      <h1 className="hud text-[24px] leading-tight">The game has a bug of its own</h1>
      <p className="text-ink-2">Your company is saved. Loading the page again should do it.</p>
      <button type="button" className="keycap keycap-fix keycap-lg" onClick={() => location.reload()}>Load it again</button>
    </main>
  );
}
