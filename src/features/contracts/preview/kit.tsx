'use client';

// The kit behind every client product. A product is one drawing whose pieces are wrapped in <Part>.
// The seed decides how each piece is broken and in which order pieces heal; health decides how many repairs are done.
import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type SVGProps,
} from 'react';
import { flushSync } from 'react-dom';
import { chance, createRng, float, hashSeed, pick, weighted, type Rng } from '@/game/rng';
import { prefersReducedMotion } from '@/lib/motion';
import s from './preview.module.css';

/** Every part takes two repairs: it springs into place, then its looks come back. That way even a small bug shows. */
export const REPAIRS = 2;
/** Milliseconds between two repairs that are due at the same moment. */
export const STAGGER = 45;

/** Where a broken part can end up, and what it can look like there. */
const POSES = ['shift', 'rotate', 'drop', 'flip', 'stretch', 'double'] as const;
const LOOKS = ['color', 'dead', 'scramble', 'missing', 'off'] as const;
type Pose = (typeof POSES)[number];
type Look = (typeof LOOKS)[number];
export type Glitch = Pose | Look;

type Box = readonly [x: number, y: number, w: number, h: number];

interface PartProps {
  /** Roughly when it heals, 0 to 1. Left out, any time. From 0.9 up the order is fixed, so 1 is the grand finale. */
  at?: number;
  /** What may go wrong with it. Left out, anything may. */
  glitch?: readonly Glitch[];
  /** How far it may stray. 1 for a button, about 0.2 for something that fills the frame. */
  loose?: number;
  /** Height of its middle, so a dropped part lands on the floor of the frame. */
  y?: number;
  /** Outline of a picture, which lets it go missing. */
  box?: Box;
  /** A particular wrong place it likes to end up in, as a CSS transform: the map pin in the lake. With `glitch={[]}`, always. */
  stray?: string;
  children: ReactNode;
  /** Filled in by product(). */
  n?: number;
}
type Spec = Omit<PartProps, 'children' | 'n'> & { text: boolean };

export interface Product {
  art: ReactNode;
  parts: readonly Spec[];
  colors: Record<string, string>;
  /** What this product says when it does not know what to say. */
  words: readonly string[];
}

/** What differs from one client to the next. */
interface Client<K extends string> {
  words: readonly string[];
  colors?: Readonly<Partial<Record<K, string>>>;
}

/**
 * Turns a drawing into a product. Colours are drawn through CSS variables so a broken part can lose them,
 * and every <Part> gets a number so repairs can be spread evenly over however many there are.
 * Parts must sit directly in the returned tree: inside a component of their own they would not be found.
 * With a single client, everybody gets the same product. Each is drawn once, the first time it is needed.
 */
export function product<K extends string, W extends Client<K>>(
  colors: Record<K, string>,
  draw: (c: Record<K, string>, who: W) => ReactNode,
  clients: readonly W[],
): (client: number) => Product {
  const names = Object.fromEntries(Object.keys(colors).map((k) => [k, `var(--p-${k})`])) as Record<K, string>;
  const drawn: Product[] = [];
  return (client) => (drawn[client % clients.length] ??= assemble(clients[client % clients.length]!));

  function assemble(who: W): Product {
    const parts: Spec[] = [];
    const visit = (node: ReactNode, owner?: Spec): ReactNode =>
      Children.map(node, (child) => {
        if (!isValidElement<PartProps>(child)) return child;
        if (child.type === T && owner) owner.text = true;
        const inside = child.props.children;
        if (typeof inside !== 'object') return child;
        if (child.type !== Part) return cloneElement(child, {}, visit(inside, owner));
        const spec: Spec = { ...child.props, text: false };
        const n = parts.push(spec) - 1;
        return cloneElement(child, { n }, visit(inside, spec));
      });
    return { art: visit(draw(names, who)), parts, colors: { ...colors, ...who.colors }, words: who.words };
  }
}

// ---- Damage ----------------------------------------------------------------

type Rgb = [number, number, number];
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const light = ([r, g, b]: Rgb) => r * 0.3 + g * 0.59 + b * 0.11;
const mix = (a: Rgb, b: Rgb, t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * t)).join(' ')})`;
const paint = (colors: Record<string, string>, change: (c: Rgb, i: number) => string) =>
  Object.fromEntries(Object.entries(colors).map(([k, v], i) => [`--p-${k}`, change(rgb(v), i)])) as CSSProperties;

export const clean = (colors: Record<string, string>) => paint(colors, (c) => mix(c, c, 0));
/** Damage is tinted like the corruption in the editor (rot-3 and rot-4), so both read as the same illness. */
const GRIME: Rgb = [92, 58, 56];
const RUST: Rgb = [171, 74, 56];

interface Fate {
  /** 0 heals first. */
  rank: number;
  pose: Pose | undefined;
  look: Look | undefined;
  /** Wrong colours, and the wrong place on top of them. */
  skin: CSSProperties;
  astray: CSSProperties;
  twitch: boolean;
}

function place(rng: Rng, pose: Pose | undefined, loose: number, y: number): string {
  const n = (min: number, max: number) => Math.round(float(rng, min, max) * loose * 10) / 10;
  const side = chance(rng, 0.5) ? 1 : -1;
  const up = chance(rng, 0.5) ? 1 : -1;
  switch (pose) {
    case 'shift':
      return `translate(${side * n(14, 40)}px, ${up * n(8, 24)}px) rotate(${n(-8, 8)}deg)`;
    case 'rotate':
      return `translate(${n(-6, 6)}px, ${n(-6, 6)}px) rotate(${side * n(18, 80)}deg)`;
    case 'drop':
      return `translate(${side * n(0, 20)}px, ${Math.round((270 - y) * loose - float(rng, 2, 14))}px) rotate(${side * n(8, 55)}deg)`;
    case 'flip':
      return `translate(${n(-6, 6)}px, ${n(-4, 4)}px) ${pick(rng, ['rotate(180deg)', 'scale(-1, 1)', 'scale(1, -1)'])}`;
    case 'stretch': {
      const k = 1 + 0.65 * loose;
      return `translate(${n(-8, 8)}px, 0px) ${chance(rng, 0.6) ? `scale(${k}, ${1 / k})` : `scale(${1 / k}, ${k})`}`;
    }
    default:
      return `translate(${side * n(2, 6)}px, ${up * n(1, 5)}px) rotate(${side * n(2, 9)}deg)`;
  }
}

/** Deals every part its damage and its turn to heal. */
export function cast({ parts, colors }: Product, seed: number): Fate[] {
  const rng = createRng(hashSeed('preview', seed));
  const turn = parts.map(({ at }) => (at === undefined ? float(rng, 0, 0.9) : at < 0.9 ? at + float(rng, -0.15, 0.15) : 1 + at));
  const order = turn.map((_, n) => n).sort((a, b) => turn[a]! - turn[b]!);
  const palette = Object.values(colors).map(rgb);
  // Dirt darkens what is light and lightens what is dark. Otherwise it would not show on ink.
  const grimy = paint(colors, (c) => mix(c, light(c) < 90 ? RUST : GRIME, 0.4));
  const dead = paint(colors, (c) => mix([light(c), light(c), light(c)], [110, 108, 116], 0.45));

  return parts.map(({ glitch, loose = 1, box, y = box ? box[1] + box[3] / 2 : 135, stray, text }, n) => {
    const poses = POSES.filter((p) => !glitch || glitch.includes(p));
    const looks = LOOKS.filter((l) => (glitch ? glitch.includes(l) : l === 'color' || l === 'dead' || (l === 'scramble' && text) || (l === 'missing' && box)));
    // Rust is the usual look. Words go wrong more often than colours, because that is where the jokes are.
    const weights = { color: 2, dead: 1.5, scramble: 5, missing: 2, off: 9 };
    const look = weighted<Look | undefined>(rng, [[undefined, poses.length ? 3 : 0], ...looks.map((l) => [l, weights[l]] as const)]);
    // Some parts with ruined looks stay roughly where they belong, so the product can still be recognised.
    const pose = poses.length && !(look && chance(rng, 0.35)) ? pick(rng, poses) : undefined;
    const usual = place(rng, pose, loose, y);
    const transform = stray && (glitch?.length === 0 || chance(rng, 0.65)) ? stray : usual;

    const [skip, hue] = [1 + Math.floor(rng() * (palette.length - 1)), chance(rng, 0.5) ? 1 : 2];
    const wrong = () =>
      paint(colors, (_, i) => {
        const c = palette[(i + skip) % palette.length]!;
        return mix([c[hue]!, c[(hue + 1) % 3]!, c[(hue + 2) % 3]!], RUST, 0.35);
      });
    const skin = { ...(look === 'dead' ? dead : look === 'color' ? wrong() : grimy) };
    const twitch = chance(rng, 0.3);
    return { rank: order.indexOf(n), pose, look, skin, astray: { ...skin, transform, opacity: look === 'off' ? 0 : 1 }, twitch };
  });
}

const WORDS = [
  'NaN',
  'null',
  'undefined',
  '[object Object]',
  '%s',
  'TODO',
  '???',
  '404',
  '-1',
  'Infinity',
  'lorem ipsum',
  'true',
  '&nbsp;',
  'string',
  'test test',
  'Error: ok',
  'undefined undefined',
  'insert text here',
];
const GLYPHS = '#%&@?!$§ßØÞæ×÷¿¥£{}<>/|=+*0123456789';

function garble(text: string, seed: number, own: readonly string[]) {
  const rng = createRng(hashSeed(seed, text));
  const fits = (w: string) => w.length <= text.length * 1.4 + 2;
  if (own.some(fits) && chance(rng, 0.45)) return pick(rng, own.filter(fits));
  if (chance(rng, 0.6)) return pick(rng, WORDS.filter(fits));
  return Array.from(text, (ch) => (ch === ' ' || chance(rng, 0.3) ? ch : pick(rng, [...GLYPHS]))).join('');
}

// ---- Rendering -------------------------------------------------------------

/** What stays the same for as long as a preview shows one product. */
export interface Stage {
  fates: readonly Fate[];
  seed: number;
  words: readonly string[];
  clean: CSSProperties;
}
export const StageContext = createContext<Stage | null>(null);
/** How many repairs are done now, and how many were before the last change. */
export const WaveContext = createContext({ healed: 0, from: 0 });
/** The looks of the part around a drawing. A plain string, so nothing inside re-renders until it really changes. */
const PartContext = createContext<'ok' | 'broken' | 'scrambled'>('ok');

/** One piece of a product. Broken until enough bugs are fixed, then it springs into place and comes back to life. */
export function Part({ n = 0, box, children }: PartProps) {
  const { fates, clean: cleanSkin } = use(StageContext)!;
  const { healed, from } = use(WaveContext);
  const around = use(PartContext);
  const { rank, pose, look, skin, astray, twitch } = fates[n]!;
  const first = rank * REPAIRS;
  const target = Math.min(REPAIRS, Math.max(0, healed - first));
  /** Its repairs so far, on screen. Follows `target` after this part's place in the wave. */
  const [done, setDone] = useState(target);
  const [flash, setFlash] = useState<{ box: DOMRect; landed: boolean } | null>(null);
  const ref = useRef<SVGGElement>(null);

  // Read once, when the part's turn comes up: a later step must not hurry a part that is already waiting.
  const wait = useEffectEvent(() => (prefersReducedMotion() ? 0 : Math.max(0, target > done ? first - from : from - first - REPAIRS) * STAGGER));
  useEffect(() => {
    if (done === target) return;
    const timer = setTimeout(() => {
      flushSync(() => setDone(target));
      setFlash(target > done && ref.current ? { box: ref.current.getBBox(), landed: done === 0 } : null);
    }, wait());
    return () => clearTimeout(timer);
  }, [done, target]);

  const lost = done === 0;
  const whole = done === REPAIRS;
  const cls = `${s.part} ${lost ? s.lost : ''} ${whole ? '' : s.broken}`;
  return (
    <PartContext value={whole ? 'ok' : look === 'scramble' ? 'scrambled' : 'broken'}>
      {pose === 'double' &&
        (lost || flash?.landed) &&
        [2, 1].map((i) => (
          <g key={i} className={cls} style={lost ? { ...astray, transform: `translate(${i * 9}px, ${i * -7}px) ${astray.transform}`, opacity: 1 - i * 0.28 } : { ...skin, opacity: 0 }}>
            {children}
          </g>
        ))}
      <g
        ref={ref}
        className={cls}
        data-twitch={twitch || undefined}
        // A healed part keeps its colours even while the part around it has lost them.
        style={lost ? astray : !whole ? skin : around === 'ok' ? undefined : cleanSkin}
      >
        {!whole && look === 'missing' && box ? <Checker box={box} /> : children}
      </g>
      {flash && <Flash {...flash} whole={whole} onDone={() => setFlash(null)} />}
    </PartContext>
  );
}

/** The heal moment: green corners close on the spot where a part lands, and light runs over it as its looks come back. */
function Flash({ box: { x, y, width: w, height: h }, landed, whole, onDone }: { box: DOMRect; landed: boolean; whole: boolean; onDone: () => void }) {
  const [l, t, r, b] = [x - 3, y - 3, x + w + 3, y + h + 3];
  const c = Math.min(9, w / 3 + 2, h / 3 + 2);
  return (
    <>
      {whole && (
        <svg x={x} y={y} width={w} height={h}>
          <path
            className={s.sweep}
            // When it lands in the same moment, the light waits for that.
            style={{ '--w': `${w + h * 0.5 + 24}px`, animationDelay: landed ? '190ms' : undefined } as CSSProperties}
            onAnimationEnd={landed ? undefined : onDone}
            d={`M${-h * 0.5 - 22} ${h}L-22 0H-6L${-h * 0.5 - 6} ${h}z`}
          />
        </svg>
      )}
      {landed && (
        <path
          className={s.corners}
          onAnimationEnd={onDone}
          d={`M${l} ${t + c}V${t}h${c}M${r - c} ${t}H${r}v${c}M${r} ${b - c}V${b}h${-c}M${l + c} ${b}H${l}v${-c}`}
        />
      )}
    </>
  );
}

/** What game engines show when a picture is missing. */
function Checker({ box: [x, y, w, h] }: { box: Box }) {
  const cell = Math.max(5, Math.min(w, h) / 4);
  const [cols, rows] = [Math.max(2, Math.round(w / cell)), Math.max(2, Math.round(h / cell))];
  const [cw, ch] = [w / cols, h / rows];
  let d = '';
  for (let i = 0; i < cols * rows; i++) {
    const [col, row] = [i % cols, Math.floor(i / cols)];
    if ((col + row) % 2) d += `M${x + col * cw} ${y + row * ch}h${cw}v${ch}h${-cw}z`;
  }
  return (
    <>
      <rect x={x} y={y} width={w} height={h} fill="#26131f" />
      <path d={d} fill="#d957b8" />
    </>
  );
}

/** Text that a scrambled part gets wrong. `bad` is what it says instead; left out, garbage. */
export function T({ children, bad, ...rest }: SVGProps<SVGTextElement> & { children: string; bad?: string }) {
  const scrambled = use(PartContext) === 'scrambled';
  const { seed, words } = use(StageContext)!;
  const ref = useRef<SVGTextElement>(null);
  const was = useRef(scrambled);

  // Healing decodes the text from left to right, straight into the DOM.
  useEffect(() => {
    const decode = was.current && !scrambled && !prefersReducedMotion();
    was.current = scrambled;
    const node = ref.current?.firstChild;
    if (!decode || !(node instanceof Text)) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const done = Math.min(1, Math.max(0, (now - start) / 380));
      const solved = Math.floor(done * children.length);
      const noise = Array.from({ length: children.length - solved }, (_, i) => GLYPHS[(Math.floor(now / 45) * 7 + i * 11) % GLYPHS.length]);
      const next = children.slice(0, solved) + noise.join('');
      if (node.data !== next) node.data = next;
      if (done < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [scrambled, children]);

  return (
    <text ref={ref} {...rest}>
      {scrambled ? (bad ?? garble(children, seed, words)) : children}
    </text>
  );
}

type Move =
  | 'sway'
  | 'bob'
  | 'drift'
  | 'spin'
  | 'go'
  | 'rise'
  | 'blink'
  | 'beat'
  | 'pulse'
  | 'lap'
  | 'inch'
  | 'shuttle'
  | 'ping'
  | 'hop'
  | 'stamp'
  | 'tick'
  | 'press'
  | `show${1 | 2 | 3 | 4 | 5}`;

/** A calm loop around a healed piece. Stops inside broken parts and when the preview is not live. */
export function Idle({
  move,
  every,
  from = 0,
  by,
  to,
  origin,
  finale = false,
  children,
}: {
  move: Move;
  /** Seconds per round, and where in the round to start (negative waits first). */
  every?: number;
  from?: number;
  /** Size of the movement: degrees for sway, pixels for bob, drift and rise, a factor for pulse, opacity for beat. */
  by?: string;
  /** Where `go` goes. */
  to?: readonly [x: number, y: number];
  /** Pivot in drawing coordinates. Left out, the middle of the piece. */
  origin?: string;
  /** Only once the whole product works, and in step with every other finale. */
  finale?: boolean;
  children: ReactNode;
}) {
  return (
    <g
      className={`${s.idle} ${s[move]} ${finale ? s.finale : ''}`}
      style={
        {
          animationDuration: every && `${every}s`,
          animationDelay: `${-from}s`,
          '--by': by,
          '--x': to && `${to[0]}px`,
          '--y': to && `${to[1]}px`,
          ...(origin && { transformBox: 'view-box', transformOrigin: origin }),
        } as CSSProperties
      }
    >
      {children}
    </g>
  );
}

// ---- Shapes: many in one path keeps the node count down ----------------------

/** Rounded rectangles. */
export const rects = (r: number, ...boxes: Box[]) =>
  boxes
    .map(([x, y, w, h]) =>
      r
        ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`
        : `M${x} ${y}h${w}v${h}h${-w}z`,
    )
    .join('');

/** Circles. */
export const dots = (...at: (readonly [x: number, y: number, r: number])[]) =>
  at.map(([x, y, r]) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z`).join('');

/** A stretch of circle. Angles in turns, clockwise from the top. */
export function arc(x: number, y: number, r: number, from: number, to: number) {
  const p = (t: number) => `${(x + Math.sin(t * Math.PI * 2) * r).toFixed(1)} ${(y - Math.cos(t * Math.PI * 2) * r).toFixed(1)}`;
  return `M${p(from)}A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${p(to)}`;
}
