import type { ReactNode } from 'react';
import { CONTRACTS } from '@/game/config/contracts';
import { dots, Idle, Part, product, rects, T } from './kit';

// ---- Weather -------------------------------------------------------------------

/** A flat-bottomed cloud, 84 wide and 40 high. */
const cloud = (x: number, y: number, k = 1) =>
  dots([x + 16 * k, y + 28 * k, 12 * k], [x + 36 * k, y + 18 * k, 18 * k], [x + 58 * k, y + 24 * k, 14 * k], [x + 72 * k, y + 30 * k, 10 * k]) +
  rects(0, [x + 16 * k, y + 26 * k, 56 * k, 14 * k]);
const rays = (x: number, y: number, from: number, to: number, count: number) =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    const p = (r: number) => `${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)}`;
    return `M${p(from)}L${p(to)}`;
  }).join('');

const DAYS = [
  ['Wed', 'sun', '19°'],
  ['Thu', 'cloud', '17°'],
  ['Fri', 'rain', '14°'],
  ['Sat', 'sun', '20°'],
  ['Sun', 'sun', '21°'],
] as const;

export const weather = product(
  {
    sky: CONTRACTS.weather.accent,
    haze: '#b5ecff',
    sun: '#ffd35e',
    cloud: '#ffffff',
    sea: '#2f93c8',
    deep: '#2479ab',
    hill: '#4fb583',
    grove: '#359468',
    ink: '#0f3a56',
    stone: '#fff6e2',
    red: '#ff6b57',
  },
  (c) => (
    <>
      <Part at={0.55} glitch={['color']} loose={0.2}>
        <rect width={360} height={210} fill={c.sky} />
        <path d="M0 132Q90 112 180 128T360 120V210H0z" fill={c.haze} />
      </Part>
      <Part at={0.97} y={66} glitch={['drop']}>
        <Idle move="spin" every={80} origin="262px 66px">
          <path d={rays(262, 66, 39, 48, 12)} stroke={c.sun} strokeWidth={5} strokeLinecap="round" />
        </Idle>
        <circle cx={262} cy={66} r={31} fill={c.sun} />
      </Part>
      <Part at={0.4} y={60}>
        <Idle move="drift" every={26} by="16px">
          <path d={cloud(270, 62, 1)} fill={c.cloud} />
        </Idle>
      </Part>
      <Part at={0.4} y={40}>
        <Idle move="drift" every={34} by="-22px">
          <path d={cloud(140, 14, 0.7)} fill={c.cloud} />
        </Idle>
      </Part>
      <Part at={0.3} loose={0.3} y={190}>
        <path d="M60 210C84 158 132 142 170 160S232 190 262 212z" fill={c.hill} />
        <path d="M150 210C176 178 214 170 262 212z" fill={c.grove} />
      </Part>
      <Part at={0.35} loose={0.25} y={195}>
        <path d="M0 184q15 -7 30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0V214H0z" fill={c.sea} />
        <Idle move="drift" every={9} by="6px">
          <path d="M-20 198q15 -6 30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0V214H-20z" fill={c.deep} />
        </Idle>
      </Part>
      <Part y={150}>
        <path d="M296 186L301 112H323L328 186z" fill={c.stone} />
        <path d="M299.5 134H324.5L325.6 150H298.4zM297.4 166H326.6L328 186H296z" fill={c.red} />
        <path d="M299 112H325V107H299zM302 107V94H322V107zM300 94L312 84L324 94z" fill={c.ink} />
        <rect x={307} y={96} width={10} height={11} fill={c.sun} />
      </Part>
      <Part y={180}>
        <Idle move="bob" every={5} by="3px">
          <path d="M44 186h40l-7 11h-26z" fill={c.red} />
          <path d="M62 182V146L42 182zM66 182V152L82 182z" fill={c.stone} />
        </Idle>
      </Part>
      <Part y={100}>
        <Idle move="sway" every={6} by="5deg" origin="150px 156px">
          <path d="M150 156Q176 130 196 98" stroke={c.ink} strokeWidth={1} fill="none" />
          <path d="M196 74L210 92L196 116L182 92z" fill={c.red} />
          <path d="M196 74L210 92H182z" fill={c.sun} />
          <path d="M196 116q6 6 0 12t0 12" stroke={c.red} strokeWidth={2.5} fill="none" />
        </Idle>
      </Part>
      <Part y={26} at={0.6}>
        <T x={18} y={31} fontSize={14} fontWeight={700} fill={c.ink} bad="Your sofa">
          Harbour Point
        </T>
      </Part>
      <Part at={1} glitch={['scramble']}>
        <T x={13} y={100} fontSize={78} fontWeight={800} letterSpacing={-4} fill={c.ink} bad="-273°">
          18°
        </T>
      </Part>
      <Part y={118} at={0.7}>
        <T x={19} y={120} fontSize={13} fontWeight={600} fill={c.ink} bad="Indoor snow">
          Kite weather
        </T>
      </Part>
      <Part y={136} at={0.6}>
        <T x={19} y={138} fontSize={11} fontWeight={500} fill={c.ink} bad="Wind: yes">
          Wind 12 km/h
        </T>
      </Part>
      <Part at={0.25} loose={0.2} y={240} glitch={['rotate', 'shift', 'color', 'dead', 'stretch']}>
        <rect x={-10} y={208} width={380} height={72} fill={c.ink} />
      </Part>
      {DAYS.map(([day, sky, temp], i) => {
        const x = 36 + i * 72;
        return (
          <Part key={day} y={238}>
            <T x={x} y={223} fontSize={10} fontWeight={600} textAnchor="middle" fill={c.haze} bad="Tue">
              {day}
            </T>
            {sky === 'sun' ? <circle cx={x} cy={236} r={7} fill={c.sun} /> : <path d={cloud(x - 13, 229, 0.32)} fill={c.cloud} />}
            {sky === 'rain' && <path d={`M${x - 6} 244l-1.5 4M${x} 244l-1.5 4M${x + 6} 244l-1.5 4`} stroke={c.sky} strokeWidth={1.5} strokeLinecap="round" />}
            <T x={x + 2} y={261} fontSize={12} fontWeight={800} textAnchor="middle" fill={c.stone}>
              {temp}
            </T>
          </Part>
        );
      })}
    </>
  ),
  [{ words: ['yes', 'Tue', 'snow (indoors)', '-273°', 'no'] }],
);

// ---- Restaurant: a table seen from above --------------------------------------------

const SERIF = 'Georgia, "Times New Roman", serif';
const TABLE = {
  cloth: '#fff1e2',
  check: CONTRACTS.restaurant.accent,
  paper: '#fffbf2',
  shade: '#dc6a4e',
  ink: '#4b2016',
  mark: '#d8452f',
  red: '#d8452f',
  olive: '#7d9b4a',
  plate: '#ffffff',
  rim: '#efe0cf',
  pasta: '#f8cc63',
  sauce: '#dd9a35',
  lake: '#86cbe4',
  land: '#dfe3b8',
};
type TableInk = Record<keyof typeof TABLE, string>;

const stripes = (count: number, from: number, step: number, line: (at: number) => string) => Array.from({ length: count }, (_, i) => line(from + i * step)).join('');
const down = (x: number) => `M${x} 0V270`;
const across = (y: number) => `M0 ${y}H360`;

const pasta = (c: TableInk) => (
  <>
    <path d={dots([275, 74, 32], [252, 66, 12], [296, 84, 13], [268, 98, 12], [284, 50, 12])} fill={c.pasta} />
    <path
      d="M250 66c8 -18 34 -22 44 -6s2 34 -16 36s-30 -14 -20 -26s26 -8 28 2s-10 14 -16 10M246 78c4 20 32 28 48 12M262 48c14 -8 34 0 38 18M258 92c10 8 26 6 34 -4"
      stroke={c.sauce}
      strokeWidth={3}
      fill="none"
      strokeLinecap="round"
    />
    <path d={dots([262, 72, 9], [286, 64, 9], [280, 88, 9])} fill={c.red} />
    <path d="M270 56c-8 -10 2 -16 8 -12c2 6 -2 11 -8 12zM272 57c0 -8 10 -10 13 -5c-2 6 -8 8 -13 5z" fill={c.olive} />
  </>
);
const ramen = (c: TableInk) => (
  <>
    <circle cx={275} cy={74} r={43} fill={c.sauce} />
    <path
      d="M240 60q9 -9 18 0t18 0M236 71q9 -9 18 0t18 0t18 0M238 82q9 -9 18 0t18 0t18 0M246 93q9 -9 18 0t18 0"
      stroke={c.pasta}
      strokeWidth={5}
      fill="none"
      strokeLinecap="round"
    />
    <path d={dots([294, 58, 13], [268, 100, 9])} fill={c.plate} />
    <circle cx={294} cy={58} r={7} fill={c.pasta} />
    <path d="M296 80l18 4l-5 19l-18 -5z" fill={c.shade} />
    <path d="M268 105a5 5 0 1 1 4 -8" stroke={c.red} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    <path d={dots([252, 50, 2.5], [260, 44, 2.5], [268, 51, 2.5], [276, 42, 2.5], [244, 88, 2.5])} fill={c.olive} />
  </>
);
/** Pie of the day. The goat on it is asleep. */
const pie = (c: TableInk) => (
  <>
    <path d={dots(...Array.from({ length: 18 }, (_, i) => [275 + Math.cos(i * 0.349) * 36, 74 + Math.sin(i * 0.349) * 36, 7.5] as const))} fill={c.sauce} />
    <circle cx={275} cy={74} r={35} fill={c.pasta} />
    <path d="M264 58C262 40 246 42 248 56M286 58C288 40 304 42 302 56" stroke={c.sauce} strokeWidth={6} fill="none" strokeLinecap="round" />
    <path d="M256 66L275 56L294 66L286 96Q275 104 264 96zM257 66l-11 5l12 4zM293 66l11 5l-12 4z" fill={c.rim} />
    <path d="M262 74q4 4 8 0M280 74q4 4 8 0M270 90q5 5 10 0" stroke={c.ink} strokeWidth={2.5} fill="none" strokeLinecap="round" />
  </>
);

const FORK = 'M343 34v20q0 6 4 7v52h5v-52q4 -1 4 -7v-20h-2.5v18h-2v-18h-3v18h-2v-18z';
const CHOPSTICKS = 'M338 20h5l5 112h-2.5zM350 20h5l-1 112h-2.5z';

export const restaurant = product(
  TABLE,
  (c, { font, title, line, dishes, note, address, food, cutlery, weave }) => (
    <>
      <Part at={0.35} glitch={['color', 'dead']} loose={0.2}>
        <rect width={360} height={270} fill={c.cloth} />
        {weave.map(([d, width]) => (
          <path key={d} d={d} stroke={c.check} strokeWidth={width} opacity={0.42} />
        ))}
      </Part>
      <g transform="rotate(-2 104 136)">
        <Part at={0.55} loose={0.3} glitch={['flip', 'rotate', 'color']} stray="rotate(180deg)">
          <rect x={22} y={16} width={172} height={246} fill={c.shade} />
          <rect x={18} y={11} width={172} height={246} fill={c.paper} />
          <rect x={24} y={17} width={160} height={234} fill="none" stroke={c.mark} strokeWidth={1.5} />
          <Part y={42}>
            <T x={104} y={48} {...title[2]} fontFamily={font} textAnchor="middle" fill={c.mark} bad={title[1]}>
              {title[0]}
            </T>
          </Part>
          <Part y={62}>
            <T x={104} y={65} fontSize={9.5} fontWeight={500} textAnchor="middle" fill={c.ink} bad={line[1]}>
              {line[0]}
            </T>
            <path d="M44 75H164" stroke={c.olive} strokeWidth={2} />
          </Part>
          {dishes.map(([dish, end, price, bad], i) => {
            const y = 98 + i * 27;
            return (
              <Part key={dish} y={y}>
                <path d={`M${end} ${y}H${price === 'free' ? 143 : price.length === 2 ? 151 : 144}`} stroke={c.ink} strokeWidth={1.2} strokeDasharray="1.5 4" />
                <T x={36} y={y} fontSize={14} fontWeight={700} fontFamily={font} fill={c.ink}>
                  {dish}
                </T>
                <T x={173} y={y} fontSize={13} fontWeight={800} textAnchor="end" fill={c.mark} bad={bad}>
                  {price}
                </T>
              </Part>
            );
          })}
          <Part y={235}>
            <T x={104} y={239} fontSize={10} fontStyle={font && 'italic'} fontFamily={font} textAnchor="middle" fill={c.ink}>
              {note}
            </T>
          </Part>
        </Part>
      </g>
      <Part at={0.45} y={74} loose={0.8}>
        <circle cx={277} cy={79} r={57} fill={c.shade} />
        <circle cx={275} cy={74} r={57} fill={c.plate} />
        <circle cx={275} cy={74} r={43} fill={c.rim} />
      </Part>
      <Part at={0.95} y={74} box={[241, 40, 68, 68]} glitch={['missing', 'drop', 'dead']}>
        {food(c)}
      </Part>
      <Part y={74}>
        <path d={cutlery} fill={c.shade} />
      </Part>
      <Part at={0.4} y={186} loose={0.6} box={[210, 146, 136, 76]}>
        <rect x={214} y={151} width={136} height={76} fill={c.shade} />
        <rect x={210} y={146} width={136} height={76} fill={c.land} />
        <path d="M296 222C288 206 298 190 316 190S342 196 346 188V222z" fill={c.lake} />
        <path d="M210 176H346M252 146V222M300 146L276 222M210 206L252 200" stroke={c.plate} strokeWidth={6} fill="none" />
      </Part>
      <Part at={0.9} y={170} glitch={['shift', 'drop', 'color']} stray="translate(66px, 40px) rotate(24deg)">
        <path d="M252 176C240 162 241 150 252 150S264 162 252 176z" fill={c.red} />
        <circle cx={252} cy={159} r={4} fill={c.plate} />
      </Part>
      <Part y={166}>
        <path d={rects(4, [266, 153, 72, 17])} fill={c.paper} />
        <T x={302} y={165} fontSize={10} fontWeight={700} textAnchor="middle" fill={c.ink} bad="In the lake">
          {address}
        </T>
      </Part>
      <Part y={246}>
        <rect x={210} y={233} width={136} height={29} rx={5} fill={c.shade} />
        <rect x={210} y={230} width={136} height={28} rx={5} fill={c.red} />
        <T x={278} y={248.5} fontSize={13} fontWeight={700} textAnchor="middle" fill={c.plate} bad="Book a chair">
          Book a table
        </T>
      </Part>
      <Part at={1} glitch={['off']}>
        {[258, 275, 292].map((x, i) => (
          <Idle key={x} move="rise" every={3.6} from={i * 1.2} by="-24px">
            <path d={`M${x} ${[56, 48, 56][i]}q-7 -7 0 -14t0 -14`} stroke={c.plate} strokeWidth={6} strokeLinecap="round" fill="none" />
          </Idle>
        ))}
      </Part>
    </>
  ),
  [
    {
      words: ['one chair', 'soup', '$9,000', 'the lake', 'no'],
      colors: { shade: '#c9553c' },
      weave: [[stripes(10, 18, 40, down), 20], [stripes(7, 22, 40, across), 20]],
      font: SERIF,
      title: ['Nonna Lucia’s', 'No one Lucia’s', { fontSize: 20, fontWeight: 700, fontStyle: 'italic' }],
      line: ['Sit down. You look thin.', 'The lake is part of the experience'],
      // Each dish with the end of its name, where the dots begin.
      dishes: [['Minestrone', 124, '$9', '$9,000'], ['Gnocchi', 102, '$14', '1 chair'], ['Lasagna', 104, '$15', '$NaN'], ['Tiramisù', 110, '$8', '-$8'], ['Seconds', 106, 'free', 'illegal']],
      note: 'Soup comes with advice.',
      address: '4 Olive Lane',
      food: pasta,
      cutlery: FORK,
    },
    {
      words: ['one chair', 'a chair', 'chair?', '½ chair', 'QED'],
      colors: { cloth: '#f6ddb6', paper: '#27433d', ink: '#f2efe0', mark: '#ffcf5e', shade: '#1a2f2b' },
      weave: [[stripes(18, 7, 15, across), 7]],
      font: undefined,
      title: ['Noodle Theory', 'Chair Theory', { fontSize: 20, fontWeight: 900, letterSpacing: -0.5 }],
      line: ['Proven nightly. Peer reviewed.', 'Seating for one chair'],
      dishes: [['Udon', 80, '$12', '1 chair'], ['Soba', 80, '$12', '1 chair'], ['Ramen', 88, '$14', '$NaN'], ['Long noodle', 126, '$19', '∞'], ['Seconds', 102, 'free', 'illegal']],
      note: 'Slurping counts as applause.',
      address: '12 Broth St',
      food: ramen,
      cutlery: CHOPSTICKS,
    },
    {
      words: ['the lake', 'in the lake', 'wet', 'zzz', 'swim'],
      colors: { cloth: '#6d4632', paper: '#f6e7c9', ink: '#3b2519', mark: '#a03c26', shade: '#3d2418', rim: '#ecd9b8' },
      weave: [[stripes(10, 18, 40, down), 9], [stripes(7, 22, 40, across), 9]],
      font: SERIF,
      title: ['The Drowsy Goat', 'The Drowned Goat', { fontSize: 16.5, fontWeight: 700 }],
      line: ['Open late. The goat is not.', 'Serving the whole lake'],
      dishes: [['Goat’s cheese', 137, '$8', 'wet'], ['Pie of the day', 137, '$14', '$NaN'], ['Yesterday’s pie', 148, '$9', '-$9'], ['Chips', 82, '$5', 'wet'], ['A nap', 80, 'free', 'illegal']],
      note: 'Please do not wake the goat.',
      address: '1 Lake Road',
      food: pie,
      cutlery: FORK,
    },
  ] as const,
);

// ---- Inventory: the shelves themselves ----------------------------------------------

const SHELF = [98, 164, 230];
const BAY = [57, 141, 225, 309];

const STOCK = {
  wall: '#3a4a69',
  dark: '#232d44',
  floor: '#2b3650',
  post: '#5f86d8',
  beam: '#f08a42',
  tag: CONTRACTS.inventory.accent,
  ink: '#2a2433',
  wood: '#d3a26a',
  woodLo: '#a5774a',
  steel: '#cfd7e3',
  steelLo: '#93a2b8',
  red: '#ea5f50',
  green: '#5cc28d',
  white: '#fff8ec',
};
type StockInk = Record<keyof typeof STOCK, string>;
/** Each item draws itself standing on a shelf of height b, around the middle of its bay. */
type Item = [name: string, count: string, bad: string, draw: (x: number, b: number) => ReactNode];
const three = (x: number, gap: number) => [x - gap, x, x + gap];

const hardware = (c: StockInk): Item[] => [
  [
    'Hammers',
    '40',
    '-40',
    (x, b) => (
      <>
        <path d={rects(2, ...three(x, 23).map((h) => [h - 2.5, b - 34, 5, 34] as const))} fill={c.red} />
        <path d={three(x, 23).map((h) => `M${h - 8} ${b - 45}h13l6 5v5h-6l-3 3h-7l-3 -3z`).join('')} fill={c.steel} />
      </>
    ),
  ],
  [
    'Paint',
    '96',
    'wet',
    (x, b) => (
      <>
        <path d={rects(2, [x - 27, b - 22, 25, 22], [x + 2, b - 22, 25, 22], [x - 12, b - 45, 25, 22])} fill={c.steel} />
        <path d={rects(0, [x - 27, b - 15, 25, 9])} fill={c.red} />
        <path d={rects(0, [x + 2, b - 15, 25, 9])} fill={c.green} />
        <path d={rects(0, [x - 12, b - 38, 25, 9])} fill={c.post} />
      </>
    ),
  ],
  [
    'Bulbs',
    '212',
    'dark',
    (x, b) => (
      <>
        <path d={dots(...three(x, 23).map((h) => [h, b - 26, 10] as const)) + rects(0, ...three(x, 23).map((h) => [h - 4.5, b - 19, 9, 8] as const))} fill={c.tag} />
        <path d={rects(1.5, ...three(x, 23).map((h) => [h - 5, b - 11, 10, 11] as const))} fill={c.steelLo} />
      </>
    ),
  ],
  [
    'Tape',
    '58',
    'stuck',
    (x, b) => (
      <>
        <path d={dots([x - 14, b - 14, 14], [x + 15, b - 14, 14], [x, b - 37, 11])} fill={c.beam} />
        <path d={dots([x - 14, b - 14, 6], [x + 15, b - 14, 6], [x, b - 37, 4.5])} fill={c.wall} />
      </>
    ),
  ],
  [
    'Boxes',
    '31',
    '???',
    (x, b) => (
      <>
        <path d={rects(1.5, [x - 31, b - 25, 30, 25], [x + 1, b - 22, 30, 22], [x - 18, b - 46, 28, 21])} fill={c.wood} />
        <path d={rects(0, [x - 19, b - 25, 6, 9], [x + 13, b - 22, 6, 8], [x - 7, b - 46, 6, 8])} fill={c.woodLo} />
      </>
    ),
  ],
  [
    'Gnomes',
    '7',
    '7?',
    (x, b) => (
      <>
        <path d={three(x, 23).map((g) => `M${g - 9} ${b}q0 -20 9 -20t9 20z`).join('')} fill={c.post} />
        <path d={three(x, 23).map((g) => `M${g - 7} ${b - 20}h14q0 14 -7 15t-7 -15z`).join('')} fill={c.white} />
        <path d={dots(...three(x, 23).map((g) => [g, b - 19, 3] as const))} fill={c.wood} />
        <path d={three(x, 23).map((g) => `M${g - 9} ${b - 21}L${g + 2} ${b - 45}L${g + 9} ${b - 21}z`).join('')} fill={c.red} />
      </>
    ),
  ],
  [
    'Saws',
    '18',
    '1.8',
    (x, b) => (
      <>
        <path d={`M${x - 14} ${b - 40}L${x + 32} ${b - 33}V${b - 27}L${x - 14} ${b - 22}zM${x - 14} ${b - 18}L${x + 32} ${b - 11}V${b - 5}L${x - 14} ${b}z`} fill={c.steel} />
        <path d={rects(5, [x - 32, b - 42, 20, 20], [x - 32, b - 20, 20, 20])} fill={c.green} />
        <path d={rects(3, [x - 27, b - 36, 9, 8], [x - 27, b - 14, 9, 8])} fill={c.wall} />
      </>
    ),
  ],
  [
    'Nails',
    '9,410',
    'NaN',
    (x, b) => (
      <>
        <path d={rects(4, ...three(x, 23).map((j) => [j - 10, b - 32, 20, 32] as const))} fill={c.white} />
        <path d={rects(3, [x - 31, b - 20, 16, 18], [x - 8, b - 26, 16, 24], [x + 15, b - 14, 16, 12])} fill={c.steelLo} />
        <path d={rects(2, ...three(x, 23).map((j) => [j - 9, b - 39, 18, 8] as const))} fill={c.beam} />
      </>
    ),
  ],
  [
    'Buckets',
    '24',
    'leaky',
    (x, b) => (
      <>
        <path d={`M${x - 16} ${b - 29}q0 -14 -14 -14M${x - 28} ${b - 28}a12 13 0 0 1 24 0M${x + 4} ${b - 28}a12 13 0 0 1 24 0`} stroke={c.steelLo} strokeWidth={2} fill="none" />
        <path d={`M${x - 31} ${b - 28}h29l-4 28h-21zM${x + 1} ${b - 28}h29l-4 28h-21z`} fill={c.green} />
        <path d={rects(2, [x - 32, b - 30, 31, 5], [x, b - 30, 31, 5])} fill={c.white} />
      </>
    ),
  ],
  [
    'Plungers',
    '12',
    'one',
    (x, b) => (
      <>
        <path d={rects(2, ...three(x, 23).map((p) => [p - 2, b - 44, 4, 36] as const))} fill={c.wood} />
        <path d={three(x, 23).map((p) => `M${p - 10} ${b}q0 -15 10 -15t10 15z`).join('')} fill={c.red} />
      </>
    ),
  ],
  [
    'Tools',
    '45',
    '4 5',
    (x, b) => (
      <>
        <path d={`M${x - 13} ${b - 25}v-8q0 -5 5 -5h16q5 0 5 5v8`} stroke={c.ink} strokeWidth={4} fill="none" />
        <path d={rects(3, [x - 31, b - 27, 62, 27])} fill={c.beam} />
        <path d={rects(0, [x - 31, b - 17, 62, 3]) + rects(1, [x - 19, b - 20, 8, 9], [x + 11, b - 20, 8, 9])} fill={c.ink} />
      </>
    ),
  ],
  [
    'Mystery',
    '1',
    'let me out',
    (x, b) => (
      <>
        <path d={rects(1, [x - 29, b - 43, 58, 43])} fill={c.woodLo} />
        <path d={rects(0, [x - 26, b - 40, 52, 8], [x - 26, b - 26, 52, 9], [x - 26, b - 11, 52, 8])} fill={c.wood} />
        <T x={x} y={b - 15} fontSize={17} fontWeight={900} textAnchor="middle" fill={c.ink}>
          ?
        </T>
      </>
    ),
  ],
];
/** The same shelves, as an expedition sees them. Whatever is food was supposed to be plentiful. */
const rations = (c: StockInk) =>
  hardware(c).map(([, count, , draw], i): Item => {
    const [name, bad] = [['Ice picks', '-40'], ['Soup', 'plenty'], ['Bulbs', 'dark'], ['Donuts', 'plenty'], ['Crackers', 'plenty'], ['Morale', 'low'], ['Ice saws', '1.8'], ['Jam', 'plenty'], ['Fish', 'plenty'], ['Plungers', 'why'], ['First aid', '4 5'], ['Mystery', 'moved']][i]!;
    return [name!, count, bad!, draw];
  });

/** A rack of spoons, bowls up: how many, how tall, and the two halves of the bowl. */
const spoons = (c: StockInk) =>
  (
    [
      ['Tea', '40', 4, 36, 5, 7, c.steel],
      ['Soup', '96', 3, 43, 8, 9, c.steel],
      ['Egg', '212', 5, 28, 4.5, 6, c.tag],
      ['Jam', '58', 3, 40, 5.5, 9, c.red],
      ['Baby', '31', 4, 30, 6, 7, c.green],
      ['Wooden', '7', 3, 44, 7, 9, c.wood],
      ['Mustard', '18', 5, 33, 4, 6.5, c.tag],
      ['Salt', '9,410', 7, 22, 3.4, 4.5, c.steel],
      ['Sugar', '24', 4, 31, 6.5, 5.5, c.steel],
      ['Souvenir', '12', 4, 38, 5, 7, c.post],
      ['No. 11', '1', 1, 41, 9, 11, c.steel],
      ['Forks', '45', 4, 36, 0, 7, c.steelLo],
    ] as const
  ).map(([name, count, n, h, rx, ry, fill]): Item => [
    name,
    count,
    '11',
    (x, b) => {
      const at = Array.from({ length: n }, (_, i) => (n === 1 ? x : x - 24 + (i * 48) / (n - 1)));
      const bowl = (k: number) => at.map((s) => `M${s - rx * k} ${b - h + ry}a${rx * k} ${ry * k} 0 1 1 ${2 * rx * k} 0a${rx * k} ${ry * k} 0 1 1 ${-2 * rx * k} 0z`).join('');
      return (
        <>
          {n === 1 && <path d={`M${x - 20} ${b}v-30a20 20 0 0 1 40 0v30z`} fill={c.white} opacity={0.18} />}
          <path d={rects(1.5, ...at.map((s) => [s - 1.7, b - h + ry, 3.4, h - ry] as const)) + (rx ? bowl(1) : at.map((s) => `M${s - 5} ${b - h}h2v7h2v-7h2v7h2v-7h2v9q0 5 -5 5t-5 -5z`).join(''))} fill={fill} />
          {rx > 0 && <path d={bowl(0.55)} fill={c.ink} opacity={0.22} />}
          <path d={rects(1.5, [x - 30, b - 6, 60, 6])} fill={n === 1 ? c.red : c.woodLo} />
        </>
      );
    },
  ]);

export const inventory = product(
  STOCK,
  (c, { name: owner, icon, total, stock }) => {
    const items = stock(c);
    return (
      <>
        <Part at={0.4} glitch={['color', 'dead']} loose={0.1}>
          <rect width={360} height={270} fill={c.wall} />
          <rect y={240} width={360} height={30} fill={c.floor} />
        </Part>
        <Part at={0.3} loose={0.2} y={18} glitch={['rotate', 'shift', 'color']}>
          <rect x={-6} y={-6} width={372} height={42} fill={c.dark} />
        </Part>
        <Part y={18}>
          <path d={icon} fill={c.tag} />
          <T x={38} y={23} fontSize={14} fontWeight={800} fill={c.white}>
            {owner}
          </T>
        </Part>
        <Part at={0.25} loose={0.3} glitch={['rotate', 'shift', 'color', 'stretch']}>
          <path d={rects(1, ...[15, 99, 183, 267, 345].map((x) => [x - 3, 42, 6, 200] as const))} fill={c.post} />
        </Part>
        {SHELF.map((y) => (
          <Part key={y} y={y} loose={0.5} at={0.35} glitch={['rotate', 'drop', 'color', 'dead']}>
            <rect x={10} y={y} width={340} height={9} fill={c.beam} />
          </Part>
        ))}
        {items.map(([name, , , draw], i) => {
          const [x, b] = [BAY[i % 4]!, SHELF[Math.floor(i / 4)]!];
          return (
            <Part key={name} y={b - 22} box={[x - 28, b - 44, 56, 44]}>
              {draw(x, b)}
            </Part>
          );
        })}
        {items.map(([name, count, bad], i) => {
          const [x, b] = [BAY[i % 4]!, SHELF[Math.floor(i / 4)]!];
          return (
            <Part key={name} y={b + 5} at={0.6}>
              <rect x={x - 34} y={b - 2} width={68} height={14} rx={2} fill={c.tag} />
              <T x={x - 30} y={b + 8.5} fontSize={9} fontWeight={600} fill={c.ink}>
                {name}
              </T>
              <T x={x + 30} y={b + 8.5} fontSize={9.5} fontWeight={900} textAnchor="end" fill={c.ink} bad={bad}>
                {count}
              </T>
            </Part>
          );
        })}
        <Part at={0.96} y={256}>
          <Idle move="drift" every={22} by="138px" finale>
            <path d="M172 240V44" stroke={c.red} strokeWidth={16} opacity={0.14} />
            <path d="M172 240V44" stroke={c.red} strokeWidth={1.5} opacity={0.8} />
            <path d={rects(5, [160, 244, 40, 15]) + rects(1.5, [168, 238, 8, 8])} fill={c.white} />
            <path d={dots([169, 260, 5], [191, 260, 5]) + rects(3, [181, 247, 15, 7])} fill={c.ink} />
            <circle cx={191} cy={250.5} r={2} fill={c.green} />
          </Idle>
        </Part>
        <Part at={1} y={18} glitch={['scramble']}>
          <T x={346} y={23} fontSize={13} fontWeight={700} textAnchor="end" fill={c.tag} bad={total[1]}>
            {total[0]}
          </T>
        </Part>
      </>
    );
  },
  [
    {
      words: ['-40', 'lots', 'some', 'NaN', '11?', 'ask Ken'],
      name: 'Fenwick Hardware',
      icon: 'M14 11h12l5 4v4h-5l-2 3h-3v9h-5v-9h-2z',
      total: ['9,954 items, all here', 'minus forty items'],
      stock: hardware,
    },
    {
      words: ['11', 'eleven', '11?', 'no comment'],
      colors: { wall: '#61405a', dark: '#3a2338', floor: '#4b2f47', post: '#c79a56', beam: '#a86a44' },
      name: 'Museum of Small Spoons',
      icon: 'M20 9c4 0 6 4 6 8s-2 6 -4.3 6.6v7.4h-3.4v-7.4c-2.3 -.6 -4.3 -2.6 -4.3 -6.6s2 -8 6 -8z',
      total: ['9,954, all small', 'eleven spoons'],
      stock: spoons,
    },
    {
      words: ['plenty', 'loads', 'heaps', 'NaN', 'we looked'],
      colors: { wall: '#bcd6e8', dark: '#1f4560', floor: '#9dbdd3', post: '#4f7fae', beam: '#e4604f' },
      name: 'Polar Station K',
      icon: 'M22 10l2.5 8.5l8.5 2.5l-8.5 2.5l-2.5 8.5l-2.5 -8.5l-8.5 -2.5l8.5 -2.5z',
      total: ['9,954 items, all real', 'plenty of food'],
      stock: rations,
    },
  ] as const,
);
