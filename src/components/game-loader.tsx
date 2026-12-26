'use client';
import dynamic from 'next/dynamic';

// The game reads the clock, the screen size and a shared store, so it only ever runs in the browser.
// Until it arrives the page is simply the dark room it will appear in.
export const GameLoader = dynamic(() => import('./game').then((m) => m.Game), { ssr: false });
