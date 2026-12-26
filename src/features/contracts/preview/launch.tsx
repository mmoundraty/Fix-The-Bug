import { CONTRACTS } from '@/game/config/contracts';
import { arc, dots, Idle, Part, product, rects, T } from './kit';

const HUD = 'var(--font-hud)';

// ---- Mobile app: a phone beside the thing it is for ----------------------------------

const PHONE = {
  pink: CONTRACTS.mobile_app.accent,
  plum: '#4a2247',
  shell: '#2a1830',
  screen: '#fff8f4',
  blush: '#ffdbe9',
  ground: '#f0805f',
  leaf: '#54c38c',
  leafLo: '#36976a',
  pot: '#f0805f',
  potLo: '#c95f44',
  sun: '#ffd35e',
  white: '#ffffff',
};
type PhoneInk = Record<keyof typeof PHONE, string>;

const shoe = (c: PhoneInk) => (
  <Idle move="sway" every={1.8} by="-3deg" origin="40px 238px">
    <path d="M34 214C28 190 34 164 46 160C54 158 60 164 66 172C78 182 96 180 104 168L142 198C156 206 176 206 182 220V228H34z" fill={c.leaf} />
    <path d="M46 160C54 158 60 164 66 172C78 182 96 180 104 168L98 162C88 170 76 170 68 160C62 152 48 152 46 160z" fill={c.leafLo} />
    <path d="M103 186l10 -8M114 194l10 -8M125 202l10 -8" stroke={c.white} strokeWidth={4} strokeLinecap="round" />
    <path d="M44 200C58 212 80 208 92 190" stroke={c.white} strokeWidth={6} strokeLinecap="round" fill="none" />
    <path d="M30 220H184C190 232 182 242 172 242H42C32 242 24 232 30 220z" fill={c.white} />
    <path d="M32 234H182" stroke={c.plum} strokeWidth={3} strokeDasharray="7 5" />
  </Idle>
);
const boxedCat = (c: PhoneInk) => (
  <>
    <path d="M26 206L38 194H146L158 206z" fill={c.potLo} />
    <Idle move="bob" every={2.6} by="-5px">
      <path d="M58 222V180C58 158 71 149 90 149S122 158 122 180V222zM59 176L56 138L82 152zM98 152L124 138L121 176z" fill={c.shell} />
      <path d="M64 161L63 148L73 153zM116 161L117 148L107 153zM86 185h8l-4 4.5z" fill={c.pink} />
      <Idle move="blink" every={4}>
        <path d={dots([77, 174, 8.5], [103, 174, 8.5])} fill={c.sun} />
        <path d="M77 167q4 7 0 14q-4 -7 0 -14zM103 167q4 7 0 14q-4 -7 0 -14z" fill={c.shell} />
      </Idle>
      <path d="M67 186l-18 -3M67 191l-18 3M113 186l18 -3M113 191l18 3" stroke={c.white} strokeWidth={1.5} strokeLinecap="round" />
    </Idle>
    <path d="M26 206H158V262H26z" fill={c.pot} />
    <path d="M26 206L4 220L9 231L26 220zM158 206L180 220L175 231L158 220z" fill={c.potLo} />
    <path d={rects(8, [61, 197, 22, 19], [97, 197, 22, 19])} fill={c.shell} />
    <T x={92} y={242} fontSize={12} fontWeight={900} letterSpacing={0.5} textAnchor="middle" fill={c.plum} bad="NOT A CAT">
      HOME, FOR NOW
    </T>
  </>
);
const piggy = (c: PhoneInk) => (
  <>
    <Idle move="bob" every={2.4} by="17px">
      <circle cx={109} cy={143} r={14} fill={c.sun} />
      <path d="M109 134v18M113 138.5q-4 -2.5 -7.5 -.5t3.5 5t3.5 5t-7.5 -.5" stroke={c.potLo} strokeWidth={2.4} strokeLinecap="round" fill="none" />
    </Idle>
    <path d={rects(5, [70, 226, 18, 30], [130, 226, 18, 30])} fill={c.blush} />
    <path d="M162 196q13 0 11 -10t-10 -2q-2 7 8 9" stroke={c.white} strokeWidth={4.5} strokeLinecap="round" fill="none" />
    <ellipse cx={107} cy={200} rx={58} ry={41} fill={c.white} />
    <path d={`M68 174L62 152L92 162z${rects(7, [40, 187, 22, 27])}`} fill={c.blush} />
    <path d={dots([47, 196, 2.3], [47, 205, 2.3], [71, 189, 3.4]) + rects(2, [94, 160, 30, 5])} fill={c.plum} />
    <path d="M112 226c-19 -13 -14 -27 -5 -26q5 .5 5 5.5q0 -5 5 -5.5c9 -1 14 13 -5 26z" fill={c.pink} />
  </>
);

/** What lives in the ring on the screen. */
const sprout = (c: PhoneInk) => (
  <>
    <Part at={0.65} y={128}>
      <path d="M262 120h26l-4 17h-18z" fill={c.pot} />
      <path d={rects(2, [259, 116, 32, 7])} fill={c.potLo} />
    </Part>
    <Part at={0.97} y={96} glitch={['drop', 'dead', 'flip', 'stretch']}>
      <Idle move="sway" every={3.2} by="5deg" origin="275px 117px">
        <path d="M275 117V90" stroke={c.leafLo} strokeWidth={4} strokeLinecap="round" />
        <path d="M275 101C260 103 251 94 251 84C265 82 275 88 275 101z" fill={c.leaf} />
        <path d="M275 96C276 80 285 74 298 76C298 89 290 98 275 96z" fill={c.leafLo} />
      </Idle>
    </Part>
    <Part y={128} at={0.7} glitch={['flip', 'shift', 'drop']} stray="rotate(180deg)">
      <Idle move="blink" every={4.5}>
        <path d={dots([270, 127, 1.7], [280, 127, 1.7])} fill={c.shell} />
      </Idle>
      <path d="M272 130q3 3 6 0" stroke={c.shell} strokeWidth={1.5} strokeLinecap="round" fill="none" />
    </Part>
  </>
);
const ginger = (c: PhoneInk) => (
  <>
    <Part at={0.97} y={106} glitch={['drop', 'dead', 'flip', 'stretch']}>
      <Idle move="sway" every={3.4} by="5deg" origin="275px 134px">
        <path d="M249 110C249 94 259 87 275 87S301 94 301 110C301 126 291 133 275 133S249 126 249 110zM250 108L248 78L268 90zM282 90L302 78L300 108z" fill={c.leaf} />
        <path d="M275 88.5v8M267.5 89.5v5.5M282.5 89.5v5.5M251 114h6M299 114h-6" stroke={c.leafLo} strokeWidth={3} strokeLinecap="round" />
        <path d={dots([269.5, 120, 7], [280.5, 120, 7])} fill={c.white} />
        <Part y={112} at={0.7} glitch={['flip', 'shift', 'drop']} stray="rotate(180deg)">
          <Idle move="blink" every={4.5}>
            <path d={dots([264, 107, 3.2], [286, 107, 3.2])} fill={c.shell} />
          </Idle>
          <path d="M271 113.5h8l-4 4.5zM275 118q-3 4.5 -7 2M275 118q3 4.5 7 2" stroke={c.shell} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Part>
      </Idle>
    </Part>
    <Part at={0.65} y={133}>
      <path d="M258 129.5q17 7 34 0v5q-17 7 -34 0z" fill={c.pink} />
      <circle cx={275} cy={138} r={3.6} fill={c.sun} />
    </Part>
  </>
);
const coin = (c: PhoneInk) => (
  <>
    <Part at={0.65} y={108}>
      <circle cx={275} cy={110} r={27} fill={c.potLo} />
      <circle cx={275} cy={106} r={27} fill={c.sun} />
      <circle cx={275} cy={106} r={21.5} fill="none" stroke={c.potLo} strokeWidth={2} />
    </Part>
    <Part at={0.97} y={106} glitch={['drop', 'dead', 'flip', 'stretch', 'rotate']}>
      <Idle move="sway" every={3} by="7deg">
        <T x={275} y={117} fontSize={31} fontWeight={900} textAnchor="middle" fill={c.potLo}>
          $
        </T>
      </Idle>
    </Part>
    <Part at={0.7} y={90}>
      <path d="M302 76Q302.5 83.5 310 84Q302.5 84.5 302 92Q301.5 84.5 294 84Q301.5 83.5 302 76zM249 120Q249.4 126.6 256 127Q249.4 127.4 249 134Q248.6 127.4 242 127Q248.6 126.6 249 120z" fill={c.leaf} />
    </Part>
  </>
);

export const mobileApp = product(
  PHONE,
  (c, { title, size, line, hero, hello, ring, big, unit, lower, tab, badge }) => (
    <>
      <Part at={0.5} glitch={['color']} loose={0.1}>
        <rect width={360} height={270} fill={c.pink} />
      </Part>
      <Part at={0.3} loose={0.5} y={230}>
        <path d="M0 214Q100 190 200 222T360 212V270H0z" fill={c.ground} />
      </Part>
      {title.map(([word, bad], i) => (
        <Part key={word} y={44 + i * 42} at={0.6}>
          <T x={18} y={62 + i * 40} fontSize={size} fontWeight={900} letterSpacing={-2} fill={i ? c.screen : c.plum} bad={bad}>
            {word}
          </T>
        </Part>
      ))}
      <Part y={122}>
        <T x={21} y={125} fontSize={12.5} fontWeight={600} fill={c.plum} bad={line[1]}>
          {line[0]}
        </T>
      </Part>
      <Part y={196} at={0.6} loose={0.9}>
        {hero(c)}
      </Part>
      <Part at={0.35} loose={0.35} glitch={['rotate', 'shift', 'color', 'flip', 'stretch']}>
        <rect x={208} y={8} width={134} height={254} rx={22} fill={c.shell} />
        <Part at={0.4} loose={0.3}>
          <rect x={214} y={14} width={122} height={242} rx={17} fill={c.screen} />
          <path d={rects(4, [254, 18, 42, 8])} fill={c.shell} />
        </Part>
        <Part y={22}>
          <T x={225} y={27} fontSize={8.5} fontWeight={700} fill={c.plum} bad="25:61">
            9:41
          </T>
          <path d={rects(1.5, [310, 20, 15, 8])} fill={c.leaf} />
        </Part>
        <Part y={46}>
          <T x={226} y={50} fontSize={13} fontWeight={800} fill={c.plum} bad={hello[1]}>
            {hello[0]}
          </T>
        </Part>
        <Part at={0.5} y={106} loose={0.7}>
          <circle cx={275} cy={106} r={43} fill="none" stroke={c.blush} strokeWidth={9} />
        </Part>
        <Part at={0.93} y={106} glitch={['rotate', 'dead', 'flip']}>
          <path d={arc(275, 106, 43, 0, 0.84)} stroke={c.pink} strokeWidth={9} strokeLinecap="round" fill="none" />
        </Part>
        {ring(c)}
        <Part at={1} y={176} glitch={['scramble']}>
          <T x={275} y={182} fontSize={29} fontWeight={900} letterSpacing={-1} textAnchor="middle" fill={c.plum} bad={big[1]}>
            {big[0]}
          </T>
        </Part>
        <Part y={193}>
          <T x={275} y={196} fontSize={10} fontWeight={600} textAnchor="middle" fill={c.plum} bad={unit[1]}>
            {unit[0]}
          </T>
        </Part>
        {lower(c)}
        <Part y={246}>
          <path d={`M231 247v-5l6 -5l6 5v5z${tab}`} fill={c.pink} />
          <path d={rects(1, [288, 241, 3, 6], [293, 237, 3, 10], [298, 243, 3, 4]) + dots([322, 239, 3]) + 'M316 247q0 -5 6 -5t6 5z'} fill={c.plum} opacity={0.45} />
        </Part>
      </Part>
      <Part y={146} at={0.8}>
        <rect x={126} y={135} width={104} height={27} rx={13.5} fill={c.shell} />
        <rect x={126} y={132} width={104} height={27} rx={13.5} fill={c.sun} />
        <path d="M137 145.5l4 4l7 -8" stroke={c.plum} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <T x={154} y={149.5} fontSize={11} fontWeight={800} fill={c.plum} bad={badge[1]}>
          {badge[0]}
        </T>
      </Part>
    </>
  ),
  [
    {
      words: ['achoo', '+1 step', 'bless you', 'NaN'],
      title: [['Step', 'Sneeze'], ['Sprout', 'Sprain']],
      size: 46,
      line: ['You walk. It grows.', 'You sneezed. It counted.'],
      hero: shoe,
      hello: ['Morning, Bea', 'Bless you, null'],
      ring: sprout,
      big: ['8,412', 'achoo'],
      unit: ['steps today', 'sneezes today'],
      lower: (c: PhoneInk) =>
        [13, 19, 10, 22, 16, 25, 20].map((h, i) => (
          <Part key={i} y={218}>
            <path d={rects(3, [227 + i * 14.3, 231 - h, 10, h])} fill={i === 6 ? c.pink : c.blush} />
          </Part>
        )),
      tab: 'M261 247c-3 -8 2 -11 8 -11c1 8 -3 11 -8 11z',
      badge: ['Goal reached', 'Achoo! +1'],
    },
    {
      words: ['hiss', 'goodbye', 'closed', 'a dog', 'offended'],
      colors: { ground: '#f3d3a4', leaf: '#f59b4c', leafLo: '#cf6f2a', pot: '#d9a066', potLo: '#b27a43' },
      title: [['Purrfect', 'Hissy'], ['Match', 'Fit']],
      size: 42,
      line: ['Swipe right. Get sat on.', 'Swipe right. Goodbye.'],
      hero: boxedCat,
      hello: ['Cats near you', 'Cats leaving'],
      ring: ginger,
      big: ['Mog, 4', 'Closed'],
      unit: ['enjoys one box', 'cat offended'],
      lower: (c: PhoneInk) =>
        (
          [
            [241, 11, c.blush, 'M-3.5 -3.5l7 7M3.5 -3.5l-7 7', 'none'],
            [309, 11, c.sun, 'M0 -5.5l1.7 3.6l3.9 .5l-2.9 2.7l.8 3.9l-3.5 -2l-3.5 2l.8 -3.9l-2.9 -2.7l3.9 -.5z', c.plum],
            [275, 14, c.pink, 'M0 7c-11 -7.5 -8 -14.5 -3 -13.5q3 .5 3 3.5q0 -3 3 -3.5c5 -1 8 6 -3 13.5z', c.plum],
          ] as const
        ).map(([x, r, fill, sign, ink]) => (
          <Part key={x} y={216}>
            <circle cx={x} cy={216} r={r} fill={fill} />
            <path d={sign} transform={`translate(${x} 216)`} fill={ink} stroke={c.plum} strokeWidth={ink === 'none' ? 2.6 : 0} strokeLinecap="round" />
          </Part>
        )),
      tab: dots([265, 243.5, 3.4], [260, 239.5, 1.8], [265, 237.5, 1.8], [270, 239.5, 1.8]),
      badge: ['It is a match', 'It is over'],
    },
    {
      words: ['-$1', 'gone', 'overdrawn', '$NaN', 'oops'],
      colors: { ground: '#7fd3a6', leaf: '#4dbd86', leafLo: '#2f8f62', potLo: '#c98a1c' },
      title: [['Tiny', 'Tinier'], ['Bank', 'Blank']],
      size: 46,
      line: ['Money, but adorable.', 'Money, but elsewhere.'],
      hero: piggy,
      hello: ['Look, money', 'Look, nothing'],
      ring: coin,
      big: ['$8.41', '-$8.41'],
      unit: ['saved this year', 'deposited, sort of'],
      lower: (c: PhoneInk) =>
        (
          [
            ['Found in sofa', 'Lost in sofa', '+$2', '-$2'],
            ['Bus fare', 'Yacht', '-$3', '-$3m'],
          ] as const
        ).flatMap(([what, badWhat, sum, badSum], i) => [
          <Part key={what} y={209 + i * 15}>
            <T x={226} y={212 + i * 15} fontSize={9} fontWeight={600} fill={c.plum} bad={badWhat}>
              {what}
            </T>
          </Part>,
          <Part key={sum} y={209 + i * 15}>
            <T x={325} y={212 + i * 15} fontSize={9.5} fontWeight={800} textAnchor="end" fill={i ? c.plum : c.leafLo} bad={badSum}>
              {sum}
            </T>
          </Part>,
        ]),
      tab: dots([265, 242, 5.2]),
      badge: ['Money is in', 'Money is out'],
    },
  ] as const,
);

// ---- Multiplayer game: a race that actually runs ---------------------------------------

const ARENA = {
  sky: '#9fe3f5',
  hill: '#6fbf6b',
  grass: CONTRACTS.multiplayer_game.accent,
  turf: '#7fb552',
  dirt: '#e3b577',
  lane: '#f4d3a0',
  white: '#fffaf0',
  ink: '#2b2940',
  lap: '#2b2940',
  red: '#f2655c',
  blue: '#4f93f2',
  gold: '#ffc93d',
  plum: '#a06be0',
  slug: '#f9e3b8',
  slugLo: '#d9b27a',
};
type ArenaInk = Record<keyof typeof ARENA, string>;

const LANES = [
  // colour, x on the track, seconds per lap
  ['red', 236, 15],
  ['blue', 150, 18.5],
  ['gold', 268, 13.5],
  ['plum', 192, 17],
] as const;

// Racers stand on 0,0 and look to the right, about 60 wide and 36 high.
const snail = (c: ArenaInk, color: string) => (
  <>
    <path d="M21 -20L17 -33M26 -20L29 -33" stroke={c.slug} strokeWidth={3} strokeLinecap="round" />
    <path d="M-28 0C-20 -8 -8 -8 8 -8C15 -9 14 -16 16 -20C19 -27 31 -26 32 -16C33 -5 28 0 18 0z" fill={c.slug} />
    <circle cx={-3} cy={-18} r={15.5} fill={color} />
    <path d="M-3 -16a3.5 3.5 0 0 1 -5 -4a6.5 6.5 0 0 1 11 -2a9 9 0 0 1 -3 14a11 11 0 0 1 -14 -7" stroke={c.white} strokeWidth={2.5} strokeLinecap="round" fill="none" />
    <path d={dots([17, -34, 3], [29, -34, 3])} fill={c.ink} />
    <path d="M21 -11q4 4 8 -1" stroke={c.ink} strokeWidth={1.8} strokeLinecap="round" fill="none" />
  </>
);
const giant = (c: ArenaInk, color: string) => (
  <>
    <path d={rects(3.5, [-17, -12, 13, 13], [7, -12, 13, 13])} fill={c.slugLo} />
    <path d="M-23 -13C-28 -28 -20 -40 2 -40S30 -28 26 -13Q25 -7 17 -7H-14Q-22 -7 -23 -13z" fill={c.slug} />
    <path d="M-26 -26C-27 -40 -13 -46 2 -46S30 -39 29 -27q-4 4 -9 -1q-5 6 -10 0q-6 7 -12 0q-5 7 -11 1q-7 5 -13 1z" fill={c.turf} />
    <path d="M-24.5 -14Q1 -8 27.5 -15L26 -8.5Q1 -2 -22 -8.5z" fill={color} />
    <path d={dots([-9, -51, 3.8], [-3.2, -47, 3.8], [-5.4, -40.5, 3.8], [-12.6, -40.5, 3.8], [-14.8, -47, 3.8])} fill={color} />
    <path d={dots([-9, -45.5, 3], [8, -20, 4.8], [20, -20, 4.8])} fill={c.white} />
    <path d={dots([9.8, -20, 2.3], [21.8, -20, 2.3])} fill={c.ink} />
  </>
);
const dragon = (c: ArenaInk, color: string) => (
  <>
    <ellipse cx={2} cy={1} rx={22} ry={3} fill={c.ink} opacity={0.3} />
    <path d="M38 -25q6 -6 14 -4q-5 2 -3 5q-6 3 -11 -1z" fill={c.gold} />
    <path d="M-8 -6C-20 -1 -30 -7 -27 -18l-6 1l6 -10l8 8l-4 .5C-23 -12 -17 -11 -10 -17z" fill={color} />
    <path d="M-13 -13C-13 -23 -3 -27 7 -24L13 -32C18 -39 33 -37 35 -28C35 -22 27 -21 21 -21C20 -10 14 -3 2 -3C-8 -3 -13 -7 -13 -13z" fill={color} />
    <path d="M2 -3C13 -3 18 -9 20 -17C14 -12 5 -8 -5 -5Q-2 -3 2 -3zM16 -34l-5 -7l9 3z" fill={c.slug} />
    <Idle move="sway" every={0.9} by="13deg" origin="1px -19px">
      <path d="M-3 -17L-18 -38Q-9 -40 -5 -34Q2 -39 7 -33Q9 -25 5 -17z" fill={c.white} />
    </Idle>
    <path d="M20 -33.5l7 2.5M24.5 -28.5v.1" stroke={c.ink} strokeWidth={2.6} strokeLinecap="round" />
  </>
);

export const multiplayerGame = product(
  ARENA,
  (c, { title, racers, scenery, racer, gait, prize }) => (
    <>
      <Part at={0.5} glitch={['color']} loose={0.1}>
        <rect width={360} height={100} fill={c.sky} />
      </Part>
      <Part at={0.35} loose={0.5} y={60}>
        {scenery(c)}
      </Part>
      <Part y={64} at={0.45} loose={0.7}>
        <path d={rects(3, [22, 52, 316, 30])} fill={c.ink} />
        <path d={dots(...Array.from({ length: 15 }, (_, i) => [36 + i * 20.6, i % 2 ? 56 : 52, 7] as const))} fill={c.slugLo} />
        {[c.red, c.gold, c.blue].map((fill, n) => (
          <path key={n} d={Array.from({ length: 15 }, (_, i) => (i % 3 === n ? rects(4, [28 + i * 20.6, (i % 2 ? 56 : 52) + 8, 16, 14]) : '')).join('')} fill={fill} />
        ))}
      </Part>
      <Part at={0.3} loose={0.3} y={150}>
        <rect x={-6} y={76} width={372} height={150} fill={c.grass} />
        <rect x={-6} y={84} width={372} height={134} fill={c.dirt} />
      </Part>
      <Part at={0.4} loose={0.5} y={150}>
        <path d="M0 118H360M0 151H360M0 184H360" stroke={c.lane} strokeWidth={2.5} strokeDasharray="14 10" />
        <path d={dots(...Array.from({ length: 34 }, (_, i) => [(i * 83) % 300, 92 + ((i * 47) % 121), 1 + (i % 3) * 0.7] as const))} fill={c.slugLo} />
      </Part>
      <Part at={0.6} y={150}>
        <rect x={312} y={84} width={24} height={134} fill={c.white} />
        <path d={Array.from({ length: 24 }, (_, i) => (((i % 2) + Math.floor(i / 2)) % 2 ? rects(0, [312 + (i % 2) * 12, 84 + Math.floor(i / 2) * 11.2, 12, 11.2]) : '')).join('')} fill={c.ink} />
      </Part>
      <Part y={150} at={0.6}>
        {prize(c)}
      </Part>
      {LANES.map(([color, x, lap], i) => {
        const y = 113 + i * 33.5;
        return (
          <Part
            key={color}
            y={y - 14}
            box={[x - 28, y - 36, 60, 38]}
            glitch={['drop', 'flip', 'rotate', 'stretch', 'missing', 'color', 'double']}
            stray={`translate(${170 - x}px, ${(1.5 - i) * 33.5 + i * 5}px) rotate(${[8, -24, 40, -62][i]}deg)`}
          >
            <Idle move="lap" every={lap} from={(lap * (x + 36)) / 430} by={`${-x - 36}px`} to={[394 - x, 0]} finale>
              <g transform={`translate(${x} ${y})`}>
                <path d={rects(2, [-92, -3, 74, 4])} fill={c.white} opacity={0.5} />
                <Idle move={gait[0]} every={gait[1]} by={gait[2]} from={i * 0.3} origin="-26px 0px">
                  {racer(c, c[color])}
                </Idle>
              </g>
            </Idle>
          </Part>
        );
      })}
      <Part at={0.7} y={24}>
        <path d={rects(4, [76, 9, 206, 27])} fill={c.ink} />
        <T x={179.5} y={28} fontSize={16.5} fontFamily={HUD} textAnchor="middle" fill={c.gold} bad={title[1]}>
          {title[0]}
        </T>
      </Part>
      <Part y={22}>
        <T x={10} y={27} fontSize={11} fontFamily={HUD} fill={c.lap} bad="LAP NaN">
          LAP 2/3
        </T>
      </Part>
      <Part at={0.25} loose={0.3} y={244} glitch={['rotate', 'shift', 'color', 'stretch']}>
        <rect x={-6} y={220} width={372} height={56} fill={c.ink} />
      </Part>
      {racers.map(([name, bad, ping], i) => {
        const x = 14 + i * 87;
        return [
          <Part key={`${name} n`} y={238}>
            <circle cx={x + 5} cy={236} r={5} fill={c[LANES[i]![0]]} />
            <T x={x + 15} y={240} fontSize={11} fontFamily={HUD} fill={c.white} bad={bad}>
              {name}
            </T>
          </Part>,
          <Part key={`${name} p`} y={256}>
            <path d={rects(0, [x, 255, 2.5, 3], [x + 4, 252, 2.5, 6], [x + 8, 249, 2.5, 9])} fill={c.grass} />
            <T x={x + 15} y={258} fontSize={11} fontFamily={HUD} fill={c.lane} bad="9999 ms">
              {ping}
            </T>
          </Part>,
        ];
      })}
      <Part at={1} y={24} glitch={['scramble']}>
        <path d={rects(4, [291, 9, 57, 27])} fill={c.turf} />
        <T x={319.5} y={28} fontSize={16.5} fontFamily={HUD} textAnchor="middle" fill={c.white} bad="NO!">
          GO!
        </T>
      </Part>
    </>
  ),
  [
    {
      words: ['inside Fern', 'intimate', 'Player 1', 'LAG'],
      colors: { sky: '#d5ecd0', hill: '#4f9468', dirt: '#c4a474', lane: '#e4cda3', slug: '#c3c6c9', slugLo: '#8a8f97', turf: '#6da544' },
      title: ['MOSS GIANT DERBY', 'MOSS GIANT PILE'],
      racers: [['Boulder', 'in Fern', '11 ms'], ['Fern', 'in Slabby', '16 ms'], ['Slabby', 'in Kevin', '9 ms'], ['Kevin', 'full', '21 ms']],
      scenery: (c: ArenaInk) => (
        <path d={`${[-10, 20, 48, 76, 112, 150, 188, 226, 262, 290, 318, 340].map((x, i) => `M${x} 80L${x + 19} ${[14, 30, 8, 34, 26, 32, 24, 34, 28, 10, 32, 18][i]}L${x + 38} 80z`).join('')}M0 60H360V100H0z`} fill={c.hill} />
      ),
      racer: giant,
      gait: ['bob', 0.8, '-4px'],
      prize: (c: ArenaInk) => (
        <>
          <path d={rects(2, ...[101, 134, 168, 201].map((y) => [344, y, 7, 10] as const))} fill={c.white} />
          <path d={[101, 134, 168, 201].map((y) => `M337 ${y + 1}a10.5 10 0 0 1 21 0z`).join('')} fill={c.red} />
        </>
      ),
    },
    {
      words: ['LAG', 'Player 1', 'undefined', 'NaN'],
      title: ['TURBO SNAIL LEAGUE', 'TURBO SNAIL LAG'],
      racers: [['Speedo', 'left, won', '12 ms'], ['Slimothy', 'stayed', '18 ms'], ['Escargo', 'stayed', '9 ms'], ['Kevin', 'left, won', '21 ms']],
      scenery: (c: ArenaInk) => <path d="M0 78Q50 30 112 58T230 50T360 62V100H0z" fill={c.hill} />,
      racer: snail,
      gait: ['inch', 0.9, undefined],
      prize: (c: ArenaInk) => (
        <>
          <path d={[101, 134, 168, 201].map((y) => `M341 ${y + 8}c-6 -5 -3 -16 6 -16s13 10 7 16q-7 4 -13 0z`).join('')} fill={c.hill} />
          <path d={[101, 134, 168, 201].map((y) => `M347 ${y + 7}V${y - 3}M347 ${y + 3}l4 -4M347 ${y + 4}l-4 -4`).join('')} stroke={c.grass} strokeWidth={1.5} strokeLinecap="round" />
        </>
      ),
    },
    {
      words: ['LAG', 'furious', 'still lagging', 'NaN'],
      colors: { sky: '#2e2f66', hill: '#51509a', dirt: '#7a72ad', lane: '#a9a1d6', slugLo: '#e0b48d', lap: '#fffaf0' },
      title: ['CASTLE NIGHT LIVE', 'CASTLE NIGHT LAG'],
      racers: [['Scorch', 'lagging', '14 ms'], ['Cinder', 'lagging', '17 ms'], ['Smog', 'furious', '8 ms'], ['Kevin', 'furious', '19 ms']],
      scenery: (c: ArenaInk) => (
        <>
          <path d={dots([70, 14, 1.4], [30, 10, 1.2], [288, 6, 1.2], [354, 14, 1.4], [66, 40, 1.2], [54, 6, 1], [285, 44, 1.4])} fill={c.white} />
          <path d={rects(0, [6, 36, 40, 60], [314, 42, 40, 60], [46, 48, 268, 40], ...[6, 22, 38].map((x) => [x, 31, 8, 6] as const), ...[314, 330, 346].map((x) => [x, 37, 8, 6] as const), ...Array.from({ length: 16 }, (_, i) => [54 + i * 16.5, 41, 9, 8] as const))} fill={c.hill} />
          <path d="M10 57v-7a4 4 0 0 1 8 0v7zM342 62v-7a4 4 0 0 1 8 0v7z" fill={c.gold} />
        </>
      ),
      racer: dragon,
      gait: ['bob', 1.8, '-4px'],
      prize: (c: ArenaInk) => (
        <>
          <path d={dots(...[101, 134, 168, 201].flatMap((y) => [[342, y + 5, 5], [352, y + 5, 5], [347, y - 2, 5]] as const))} fill={c.gold} />
          <path d={dots(...[101, 134, 168, 201].flatMap((y) => [[342, y + 5, 2], [352, y + 5, 2], [347, y - 2, 2]] as const))} fill={c.slug} />
        </>
      ),
    },
  ] as const,
);

// ---- Online store: four things for sale, on a rail or on the counter ---------------------

const SHOP = {
  wall: '#15474a',
  wallLo: '#0e3437',
  cream: '#fff3d8',
  glow: '#ffe28c',
  mint: CONTRACTS.ecommerce.accent,
  brass: '#e8b04b',
  coral: '#ff8266',
  lilac: '#b8a6f7',
  beam: '#7fe8b4',
  ink: '#0b2628',
};
type ShopInk = Record<keyof typeof SHOP, string>;
const COUNTER = 194;
/** Middle and colour of each of the four places. */
const PLACES = [
  [52, 'mint'],
  [137, 'coral'],
  [223, 'brass'],
  [308, 'lilac'],
] as const;

// What is missing until the very end: the light of the lamps, the other sock, the heat of the sauce.
const lamps = (c: ShopInk) =>
  (
    [
      // height of the shade's top and bottom, half width of the opening, shade
      [72, 103, 31, 'M21 103a31 31 0 0 1 62 0z'],
      [92, 124, 27, 'M129 92h16l19 32h-54z'],
      [62, 100, 17, 'M206 100a24 24 0 1 1 34 0z'],
      [82, 114, 29, 'M298 82h20q3 20 19 25v7h-58v-7q16 -5 19 -25z'],
    ] as const
  ).map(([top, rim, half, shade], i) => {
    const [x, color] = PLACES[i]!;
    return (
      <Part key={shade} y={top + 20} at={0.55}>
        <Idle move="sway" every={5 + i * 0.7} from={i * 1.3} by="2.5deg" origin={`${x}px 44px`}>
          <Part at={0.94 + i * 0.02} glitch={['off']}>
            <path d={`M${x - half} ${rim}L${x - half - 20} ${COUNTER}h${half * 2 + 40}L${x + half} ${rim}z`} fill={c.beam} opacity={0.3} />
            <ellipse cx={x} cy={COUNTER} rx={half + 20} ry={7} fill={c.beam} opacity={0.4} />
            <path d={`M${x - half + 5} ${rim}a${half - 5} ${(half - 5) * 0.5} 0 0 0 ${half * 2 - 10} 0z`} fill={c.glow} />
          </Part>
          <path d={`M${x} 44V${top}`} stroke={c.cream} strokeWidth={2} />
          <path d={rects(2, [x - 5, top - 5, 10, 9])} fill={c.brass} />
          <path d={shade} fill={c[color]} />
        </Idle>
      </Part>
    );
  });

const socks = (c: ShopInk) =>
  (
    [
      [c.cream, rects(0, [0, 15, 24, 6], [0, 27, 24, 6], [0, 39, 24, 6])],
      [c.cream, dots([6, 17, 3], [18, 23, 3], [7, 32, 3], [18, 39, 3], [7, 47, 3])],
      [c.wall, 'M12 12l9 11l-9 11l-9 -11zM12 34l9 11l-9 11l-9 -11z'],
      [c.lilac, ''],
    ] as const
  ).map(([ink, pattern], i) => {
    const [x, color] = PLACES[i]!;
    const sock = (left: number) => (
      <g transform={`translate(${left} 50) scale(1.15)`}>
        <path d="M0 0h24v52q0 7 7 10l10 5a10 10 0 0 1 -4 19h-20q-17 0 -17 -18z" fill={c[color]} />
        {pattern && <path d={pattern} fill={ink} />}
        <path d={`M0 54v14q0 18 17 18q1 -20 -17 -32zM30 61.5l11 5.5a10 10 0 0 1 -4 19h-8q-5 -12 1 -24.5z${rects(0, [0, 0, 24, 9])}`} fill={color === 'coral' ? c.brass : c.coral} />
        <path d={rects(1.5, [9, -9, 6, 14])} fill={c.cream} />
      </g>
    );
    return (
      <Part key={x} y={104} at={0.55}>
        <Idle move="sway" every={4 + i * 0.6} from={i * 1.1} by="2.5deg" origin={`${x}px 44px`}>
          <Part at={0.94 + i * 0.02} glitch={['off']}>
            {sock(x - 9)}
          </Part>
          {sock(x - 38)}
        </Idle>
      </Part>
    );
  });

const bottles = (c: ShopInk) => [
  <Part key="chillies" y={56}>
    <path d={Array.from({ length: 12 }, (_, i) => `M${17 + i * 29.5} 47q${i % 2 ? 7 : -7} 3 ${i % 2 ? 5 : -5} 11t${i % 2 ? -10 : 10} 11q${i % 2 ? 4 : -4} -7 ${i % 2 ? 1 : -1} -12t${i % 2 ? 4 : -4} -10z`).join('')} fill={c.brass} />
    <path d={Array.from({ length: 12 }, (_, i) => `M${17 + i * 29.5} 43v5`).join('')} stroke={c.mint} strokeWidth={3} strokeLinecap="round" />
  </Part>,
  ...PLACES.map(([x, color], i) => (
    <Part key={x} y={140} at={0.55}>
      <g transform={`translate(${x} ${COUNTER}) scale(${0.98 + i * 0.07})`}>
        <Part at={0.94 + i * 0.02} glitch={['off']}>
          <Idle move="pulse" every={1.6 + i * 0.2} by="1.05" origin="0px 0px">
            <g transform={`scale(${0.74 + i * 0.11})`}>
              <path d="M-24 0C-40 -18 -31 -42 -27 -58C-21 -50 -19 -48 -15 -45C-18 -70 -7 -92 4 -108C4 -90 12 -84 16 -66C20 -70 22 -76 22 -84C33 -60 41 -24 24 0z" fill={c.beam} />
              <path d="M-22 0C-31 -14 -26 -30 -22 -42C-18 -36 -14 -34 -12 -32C-12 -54 -4 -70 3 -84C4 -68 12 -62 14 -48C18 -52 19 -56 20 -62C28 -42 31 -18 22 0z" fill={c.glow} />
            </g>
          </Idle>
        </Part>
        <path d="M-14 0q-3 0 -3 -3V-50Q-17 -61 -8 -67V-88H8V-67Q17 -61 17 -50V-3q0 3 -3 3z" fill={c[color]} />
        <path d={rects(2, [-10, -102, 20, 17])} fill={c.ink} />
        <path d="M-17 -46H17V-11H-17z" fill={c.cream} />
        <path d="M0 -34q-4 -5 -8 -1q-3 3 -7 0q2 8 9 6q4 -1 6 -4q2 3 6 4q7 2 9 -6q-4 3 -7 0q-4 -4 -8 1z" fill={c.ink} />
        <path d={dots(...Array.from({ length: i + 1 }, (_, n) => [(n - i / 2) * 7, -19, 2.4] as const))} fill={c.brass} />
      </g>
    </Part>
  )),
];

export const ecommerce = product(
  SHOP,
  (c, { brand, aisles, goods, display, count, icon, line, total }) => (
    <>
      <Part at={0.45} glitch={['color', 'dead']} loose={0.1}>
        <rect width={360} height={270} fill={c.wall} />
        <rect y={COUNTER} width={360} height={76} fill={c.wallLo} />
      </Part>
      {brand.map(([word, bad, x], i) => (
        <Part key={x} y={20}>
          <T x={x} y={26} fontSize={17} fontWeight={900} letterSpacing={-0.5} fill={[c.mint, c.coral, c.brass][i]} bad={bad}>
            {word}
          </T>
        </Part>
      ))}
      {aisles.map(([word, x]) => (
        <Part key={word} y={20}>
          <T x={x} y={25} fontSize={11} fontWeight={600} fill={c.cream}>
            {word}
          </T>
        </Part>
      ))}
      <Part y={20}>
        <path d="M318 13h5l3 13h14l3 -9h-18" stroke={c.cream} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
        <path d={dots([328, 31, 2.2], [338, 31, 2.2])} fill={c.cream} />
      </Part>
      <Part y={12} at={0.85}>
        <circle cx={345} cy={12} r={7.5} fill={c.coral} />
        <T x={345} y={15.5} fontSize={10} fontWeight={900} textAnchor="middle" fill={c.ink} bad={count[1]}>
          {count[0]}
        </T>
      </Part>
      <Part at={0.25} loose={0.3} y={40} glitch={['rotate', 'drop', 'dead', 'color']}>
        <rect x={-4} y={40} width={368} height={5} fill={c.brass} />
      </Part>
      {display(c)}
      {goods.flatMap(([name, bad, price], i) => {
        const [x, color] = PLACES[i]!;
        return [
          <Part key={`${name} n`} y={208}>
            <T x={x - 34} y={210} fontSize={11.5} fontWeight={700} fill={c.cream} bad={bad}>
              {name}
            </T>
          </Part>,
          <Part key={`${name} p`} y={222}>
            <T x={x - 34} y={223} fontSize={11} fontWeight={600} fill={c[color]} bad="$NaN">
              {price}
            </T>
          </Part>,
          <Part key={`${name} a`} y={216}>
            <circle cx={x + 29} cy={215} r={8} fill={c[color]} />
            <path d={`M${x + 25} 215h8M${x + 29} 211v8`} stroke={c.ink} strokeWidth={2.2} strokeLinecap="round" />
          </Part>,
        ];
      })}
      <Part at={0.3} loose={0.4} y={250} glitch={['rotate', 'shift', 'color', 'drop']}>
        <rect x={-6} y={232} width={372} height={46} fill={c.cream} />
      </Part>
      <Part y={251}>
        {[c.mint, c.coral, c.brass].map((fill, i) => (
          <path key={fill} d={icon[i]} fill={fill} />
        ))}
      </Part>
      <Part y={251}>
        <T x={92} y={255} fontSize={13} fontWeight={700} fill={c.ink} bad={line[1]}>
          {line[0]}
        </T>
      </Part>
      <Part y={251} at={0.8}>
        <T x={236} y={256} fontSize={17} fontWeight={900} textAnchor="end" fill={c.ink} bad="$NaN.NaN">
          {total}
        </T>
      </Part>
      <Part y={251}>
        <rect x={250} y={240} width={96} height={25} rx={5} fill={c.ink} />
        <rect x={250} y={238} width={96} height={24} rx={5} fill={c.mint} />
        <T x={298} y={254.5} fontSize={12.5} fontWeight={800} textAnchor="middle" fill={c.ink} bad="Check in">
          Check out
        </T>
      </Part>
    </>
  ),
  [
    {
      words: ['one sock', '1', 'left', 'the left one', '$NaN'],
      colors: { wall: '#24507c', wallLo: '#1a3d61', ink: '#102841' },
      brand: [['Sock', 'Soup', 16], ['Republic', 'Republik', 60]],
      aisles: [['Ankle', 198], ['Knee', 242], ['Odd', 283]],
      goods: [['Stripe', 'Left', '$9'], ['Dot', 'Left', '$8'], ['Argyle', 'Left', '$12'], ['Plain', 'Left again', '$5']],
      display: socks,
      count: ['6', '1'],
      icon: [20, 42, 64].map((x) => `M${x} 241h7v9l5 2.5a3 3 0 0 1 -1 5.5h-6q-5 0 -5 -5z`),
      line: ['6 socks', '1 sock, final offer'],
      total: '$29',
    },
    {
      words: ['Lump', 'someone else’s', '$NaN', 'sold?', 'their lamp'],
      brand: [['Lamp', 'Lump', 16], ['Lamp', 'Lamb', 64], ['Lamp', 'Damp', 112]],
      aisles: [['Tall', 190], ['Small', 220], ['Moody', 258]],
      goods: [['Big Moon', 'Not yours', '$62'], ['Gerald', 'Geraldn’t', '$48'], ['Small Sun', 'Someone’s', '$39'], ['Nightcap', 'Yours?', '$74']],
      display: lamps,
      count: ['3', '-1'],
      icon: ['M18 257a9 9 0 0 1 18 0z', 'M46 243h6l6 14h-18z', 'M66 257a8 8 0 1 1 10 0z'],
      line: ['3 lamps', 'Your neighbour’s lamp'],
      total: '$149',
    },
    {
      words: ['Lethal', 'the lethal', 'milk', 'water', '$NaN', 'ow'],
      colors: { wall: '#5e2226', wallLo: '#47171b', glow: '#ffe39a', coral: '#ffb63d', brass: '#ff5c49', beam: '#ff8038', ink: '#2c0d10' },
      brand: [['Grandpa’s', 'Grandma’s', 16], ['Hot', 'Not', 101], ['Sauce', 'Source', 133]],
      aisles: [['Mild', 203], ['Hot', 239], ['Legal', 272]],
      goods: [['Mild', 'Lethal', '$7'], ['Medium', 'Lethal', '$7'], ['Hot', 'Lethal-ish', '$8'], ['Lethal', 'Mild', '$9']],
      display: bottles,
      count: ['3', '!'],
      icon: [20, 44, 68].map((x) => `M${x} 258v-9l3 -4v-5h5v5l3 4v9z`),
      line: ['3 bottles', '3 lethals, please hurry'],
      total: '$22',
    },
  ] as const,
);
