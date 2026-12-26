import { CONTRACTS } from '@/game/config/contracts';
import { arc, dots, Idle, Part, product, rects, T } from './kit';

const HUD = 'var(--font-hud)';

// ---- Calculator --------------------------------------------------------------

/** Seconds into its seven-second loop at which the finished display starts: with the whole sum on show. */
const HOLD = 3.2;
const KEYS = [
  ['7', '8', '9', '÷', 'C'],
  ['4', '5', '6', '×', '%'],
  ['1', '2', '3', '−', '='],
  ['0', '00', '.', '+'],
];

export const calculator = product(
  {
    desk: '#2f7f86',
    shade: '#23646a',
    body: '#f8efdd',
    lip: '#cdbd9c',
    lcd: '#cbdcb4',
    ghost: '#b9cba1',
    ink: '#24332b',
    key: '#4a4b59',
    keyLip: '#2a2b36',
    legend: '#fff8ea',
    op: CONTRACTS.calculator.accent,
    opLip: '#c86c18',
    fn: '#ded0b4',
    fnLip: '#a99a7b',
  },
  (c) => {
    const key = (label: string, col: number, row: number) => {
      const [x, y, h] = [60 + col * 49.5, 98 + row * 39, label === '=' ? 72 : 33];
      const [cap, lip, ink] = '÷×−+='.includes(label) ? [c.op, c.opLip, c.keyLip] : 'C%'.includes(label) ? [c.fn, c.fnLip, c.key] : [c.key, c.keyLip, c.legend];
      let face = (
        <>
          <rect x={x} y={y} width={42} height={h - 5} rx={8} fill={cap} />
          <T x={x + 21} y={y + h / 2 + 3.5} fontSize={17} fontWeight={700} textAnchor="middle" fill={ink}>
            {label}
          </T>
        </>
      );
      // When each key is pressed in the sum on the display, in seconds.
      for (const at of { '2': [0.42, 1.54], '+': [0.98], '=': [2.24] }[label] ?? [])
        face = (
          <Idle move="press" from={HOLD - at} finale>
            {face}
          </Idle>
        );
      return (
        <Part key={label} y={y + h / 2}>
          <rect x={x} y={y} width={42} height={h} rx={8} fill={lip} />
          {face}
        </Part>
      );
    };
    return (
      <>
        <Part at={0.45} glitch={['color', 'dead', 'shift']} loose={0.3}>
          <rect width={360} height={270} fill={c.desk} />
          <path d="M42 30L318 30L360 72V270H62z" fill={c.shade} />
        </Part>
        <Part at={0.4} y={150}>
          <path d="M328 40h13v150l-6.5 16l-6.5 -16z" fill={c.op} />
          <path d="M328 34h13v10h-13z M331.5 198.5l3 7.5l3 -7.5z" fill={c.keyLip} />
        </Part>
        <Part at={0.2} loose={0.16} glitch={['rotate', 'shift', 'stretch', 'color']}>
          <rect x={42} y={16} width={276} height={248} rx={22} fill={c.lip} />
          <rect x={42} y={10} width={276} height={247} rx={22} fill={c.body} />
        </Part>
        <Part y={27}>
          <path d="M68 17l3 6.5l7 .8l-5.2 4.9l1.4 7l-6.2 -3.5l-6.2 3.5l1.4 -7l-5.2 -4.9l7 -.8z" fill={c.op} />
        </Part>
        <Part y={30}>
          <T x={84} y={32} fontSize={12} fontWeight={800} fill={c.key} bad="Counts-A-Not">
            Counts-A-Lot
          </T>
        </Part>
        <Part y={27}>
          <rect x={228} y={19} width={72} height={14} rx={3} fill={c.keyLip} />
          <path d={rects(1, [231, 22, 15, 8], [248, 22, 15, 8], [265, 22, 15, 8], [282, 22, 15, 8])} fill={c.shade} />
        </Part>
        <Part at={0.6} y={63} glitch={['dead', 'color', 'shift', 'rotate']} loose={0.15}>
          <rect x={60} y={40} width={240} height={47} rx={7} fill={c.lip} />
          <rect x={63} y={43} width={234} height={41} rx={5} fill={c.lcd} />
          <text x={72} y={74} fontSize={33} fill={c.ghost} fontFamily={HUD}>
            8888888888
          </text>
        </Part>
        {KEYS.flatMap((row, y) => row.map((label, x) => key(label, x, y)))}
        <Part at={0.95} glitch={['shift', 'stretch', 'dead']} loose={0.25} y={63}>
          <g fontSize={33} fontFamily={HUD} fill={c.ink}>
            <Idle move="show1" from={HOLD} finale>
              <T x={72} y={74}>2</T>
            </Idle>
            <Idle move="show2" from={HOLD} finale>
              <T x={114} y={74}>+</T>
            </Idle>
            <Idle move="show3" from={HOLD} finale>
              <T x={156} y={74}>2</T>
            </Idle>
            <Idle move="show4" from={HOLD} finale>
              <T x={198} y={74}>=</T>
            </Idle>
          </g>
        </Part>
        <Part at={1} glitch={['scramble']}>
          <Idle move="show5" from={HOLD} finale>
            <T x={290} y={74} fontSize={33} fontFamily={HUD} fill={c.ink} textAnchor="end" bad="NaN">
              4
            </T>
          </Idle>
        </Part>
      </>
    );
  },
  [{ words: ['NaN', '-11', 'ERR', '2.9999'] }],
);

// ---- Personal website ------------------------------------------------------------

const SITE = {
  sky: CONTRACTS.personal_site.accent,
  navy: '#14284f',
  sleeve: '#23417d',
  cream: '#fff2da',
  brass: '#ffc63f',
  brassLo: '#cf8526',
  skin: '#c98258',
  red: '#ff6450',
};
type SiteInk = Record<keyof typeof SITE, string>;

/** Two quavers joined at the top. */
const note = (x: number, y: number) =>
  dots([x, y, 3.8], [x + 11, y - 2, 3.8]) + `M${x + 1.6} ${y}V${y - 17}L${x + 14.6} ${y - 20}V${y - 2}h-2.4V${y - 13}l-8.2 1.9V${y}z`;
/** A star with four points. */
const spark = (x: number, y: number, r: number) =>
  `M${x} ${y - r}q${r * 0.2} ${r * 0.8} ${r} ${r}q${r * -0.8} ${r * 0.2} ${-r} ${r}q${r * -0.2} ${r * -0.8} ${-r} ${-r}q${r * 0.8} ${r * -0.2} ${r} ${-r}z`;
/** A bee on its way to the right. */
const bee = (c: SiteInk, x: number, y: number, k = 1) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M-1 -6C-12 -9 -13 -22 -6 -21S2 -13 -1 -6zM2 -6C3 -15 9 -23 14 -19S11 -8 2 -6z" fill={c.cream} />
    <path d="M-12 0a12 8.5 0 1 1 24 0a12 8.5 0 1 1 -24 0z" fill={c.brass} />
    <path d={`${rects(0, [-5, -7.7, 4, 15.4], [2, -7.9, 4, 15.8])}${dots([9, -2, 1.5])}M-11 -2.5l-6 2.5l6 2.5z`} fill={c.navy} />
  </g>
);

/** Theo and the trombone, the slide at the end of a long arm. */
const trombone = (c: SiteInk) => (
  <>
    <Part at={0.35} y={160} loose={0.6}>
      <circle cx={270} cy={186} r={78} fill={c.cream} />
    </Part>
    <g transform="translate(262 156)">
      <Part at={0.6} loose={0.8} y={-20}>
        <path d="M-6 10H48a12 12 0 0 0 0 -24H-32" stroke={c.brassLo} strokeWidth={5} fill="none" />
      </Part>
      <Part at={0.95} loose={0.7} glitch={['shift', 'rotate', 'stretch', 'dead', 'double']} y={5}>
        <path d="M-2 0H-112M-2 10H-112" stroke={c.brassLo} strokeWidth={3} />
        <path d="M14 45L-22 43" stroke={c.sleeve} strokeWidth={13} strokeLinecap="round" />
        <Idle move="drift" every={2.6} by="-13px" finale>
          <path d="M-20 42L-62 14" stroke={c.sleeve} strokeWidth={13} strokeLinecap="round" />
          <path d="M-58 0H-176a5 5 0 0 0 0 10H-58M-62 -3V13" stroke={c.brass} strokeWidth={5} fill="none" />
          <circle cx={-62} cy={8} r={7.5} fill={c.skin} />
        </Idle>
      </Part>
      <Part at={0.45} loose={0.5} y={-10}>
        <path d="M-26 66C-26 40 -10 26 14 22H32C54 26 64 42 66 66z" fill={c.navy} />
        <path d="M12 22L22 46L34 22z" fill={c.cream} />
        <path d="M12 21l11 5l11 -5v11l-11 -5l-11 5z" fill={c.red} />
      </Part>
      <Part loose={0.7} at={0.55} y={-20}>
        <path d={dots([20, -6, 17], [5, 0, 6.5], [2, -8, 3.5]) + rects(0, [14, 6, 16, 17])} fill={c.skin} />
        <path d="M30 -18c10 6 10 20 4 28l-7 -4c3 -7 2 -14 -2 -20z" fill={c.navy} />
        <path d="M3 -14h13a2 2 0 0 1 2 2l12 1v2l-12 0q-1 6 -8 5.5t-7 -8.5z" fill={c.navy} />
      </Part>
      <Part y={-40}>
        <path d="M5 -22C5 -42 35 -42 36 -22z" fill={c.red} />
        <path d={rects(2.5, [-6, -25, 53, 6])} fill={c.navy} />
      </Part>
      <Part at={0.7} y={-20} loose={0.8}>
        <path d="M-26 -17.5C-54 -19 -70 -28 -84 -46V18C-70 0 -54 -9 -26 -10.5z" fill={c.brass} />
        <path d={rects(2, [-88, -47, 5, 66])} fill={c.brassLo} />
        <path d="M2 40L-30 6" stroke={c.sleeve} strokeWidth={13} strokeLinecap="round" />
        <circle cx={-31} cy={2} r={7.5} fill={c.skin} />
      </Part>
    </g>
    <Part at={1} glitch={['off']}>
      {[c.red, c.cream, c.red].map((fill, i) => (
        <Idle key={i} move="rise" every={3.9} from={i * 1.3} by="-15px">
          <path d={note(84 + i * 32, [146, 141, 146][i]!)} fill={fill} />
        </Idle>
      ))}
    </Part>
  </>
);

/** The hat, the rabbit, the wand. No Alonzo: he retired. */
const hat = (c: SiteInk) => (
  <>
    <Part at={0.35} y={160} loose={0.6}>
      <circle cx={270} cy={186} r={78} fill={c.red} />
    </Part>
    <Part y={150}>
      <g transform="rotate(-12 64 148)">
        <path d={rects(4, [50, 129, 28, 38])} fill={c.cream} />
        <path d="M64 139l7 9l-7 9l-7 -9z" fill={c.red} />
      </g>
    </Part>
    <Part y={146}>
      <g transform="rotate(10 102 146)">
        <path d={rects(4, [88, 127, 28, 38])} fill={c.cream} />
        <path d={`${dots([102, 141, 4], [97, 148, 4], [107, 148, 4])}M102 146l3 10h-6z`} fill={c.navy} />
      </g>
    </Part>
    <Part y={175} at={0.7}>
      <Idle move="sway" every={3.4} by="7deg" origin="136px 206px">
        <path d="M136 206L188 148" stroke={c.navy} strokeWidth={7} strokeLinecap="round" />
        <path d="M136 206l7 -7.8M181 155.8L188 148" stroke={c.cream} strokeWidth={7} strokeLinecap="round" />
      </Idle>
    </Part>
    <Part at={0.45} y={217} loose={0.6}>
      <path d={rects(4, [202, 211, 136, 12])} fill={c.brassLo} />
    </Part>
    <Part at={0.5} y={160} loose={0.7}>
      <ellipse cx={270} cy={160} rx={61} ry={12} fill={c.sleeve} />
      <ellipse cx={270} cy={159} rx={46} ry={7} fill={c.navy} />
    </Part>
    <Part at={0.96} y={125} glitch={['off', 'flip', 'stretch', 'dead']}>
      <Idle move="bob" every={3.2} by="9px" finale>
        <path d={`M261 132C248 112 247 84 256 84S269 108 267 130zM273 130C271 108 275 84 284 84S292 112 279 132z${dots([270, 144, 21])}`} fill={c.cream} />
        <path d="M261 122C254 108 253 94 257 94S264 108 264 121zM276 121C276 108 279 94 283 94S286 108 279 122zM266 147.5h8l-4 5z" fill={c.skin} />
        <path d={dots([262, 141, 2.6], [278, 141, 2.6])} fill={c.navy} />
      </Idle>
    </Part>
    <Part at={0.6} y={188} loose={0.7}>
      <path d="M222 161C222 173 318 173 318 161L307 212H233z" fill={c.navy} />
      <path d="M225 177Q270 188 315 177L312.5 189Q270 200 227.5 189z" fill={c.brass} />
      <path d="M209 160A61 12 0 0 0 331 160A61 7 0 0 1 209 160z" fill={c.sleeve} />
    </Part>
    <Part y={163} at={0.9}>
      <path d={dots([246, 164, 7.5], [294, 164, 7.5])} fill={c.cream} />
    </Part>
    <Part at={1} glitch={['off']}>
      {(
        [
          [196, 134, 10, c.cream],
          [168, 134, 7, c.brass],
          [214, 118, 7, c.brass],
        ] as const
      ).map(([x, y, r, fill], i) => (
        <Idle key={x} move="rise" every={3.3} from={i * 1.1} by="-15px">
          <path d={spark(x, y, r)} fill={fill} />
        </Idle>
      ))}
    </Part>
  </>
);

/** A straw hive that stacks itself back up, and the staff. */
const hive = (c: SiteInk) => (
  <>
    <Part at={0.35} y={160} loose={0.6}>
      <circle cx={270} cy={186} r={78} fill={c.cream} />
    </Part>
    {(
      [
        [203, 54],
        [184, 58],
        [165, 54],
        [146, 44],
        [127, 27],
      ] as const
    ).map(([y, half]) => (
      <Part key={y} y={y + 10}>
        <path d={rects(9.5, [270 - half, y, half * 2, 20])} fill={c.brass} />
        <path d={rects(1.5, [280 - half, y + 14, half * 2 - 20, 3])} fill={c.brassLo} />
      </Part>
    ))}
    <Part y={212}>
      <path d="M256 223v-13a14 14 0 0 1 28 0v13z" fill={c.navy} />
    </Part>
    <Part y={205}>
      <path d={rects(6, [168, 190, 34, 33])} fill={c.brassLo} />
      <path d={rects(2, [170, 181, 30, 10])} fill={c.red} />
      <path d={rects(2, [172, 199, 26, 15])} fill={c.cream} />
      <path d="M185 201.5l4.5 2.5v5l-4.5 2.5l-4.5 -2.5v-5z" fill={c.brass} />
    </Part>
    <Part y={140} at={0.6}>
      <path d="M16 162q20 -34 34 -14M80 172q18 -22 32 -8M146 128q8 16 20 8" stroke={c.cream} strokeWidth={2.5} strokeLinecap="round" strokeDasharray="0.1 6" fill="none" />
    </Part>
    {(
      [
        [66, 144, 1.15],
        [128, 164, 0.95],
        [184, 134, 1],
        [326, 132, 0.8],
      ] as const
    ).map(([x, y, k], i) => (
      <Part key={x} y={y}>
        <Idle move="bob" every={1.5 + i * 0.25} from={i * 0.6} by="-6px">
          {bee(c, x, y, k)}
        </Idle>
      </Part>
    ))}
    <Part at={1} glitch={['off']}>
      {(
        [
          [-34, -112],
          [88, -62],
          [-150, -26],
        ] as const
      ).map((to, i) => (
        <Idle key={i} move="go" every={5.4} from={i * 1.8} to={to}>
          {bee(c, 270, 214, 0.45)}
        </Idle>
      ))}
    </Part>
  </>
);

export const personalSite = product(
  SITE,
  (c, { logo, menu, name, line, button, dates, picture }) => (
    <>
      <Part at={0.5} glitch={['color']} loose={0.1}>
        <rect width={360} height={270} fill={c.sky} />
      </Part>
      <Part y={20}>
        <circle cx={29} cy={21} r={11} fill={c.red} />
        <path d={logo} fill={c.cream} />
      </Part>
      {menu.map(([label, x]) => (
        <Part key={label} y={20}>
          <T x={x} y={24} fontSize={11} fontWeight={600} fill={c.navy}>
            {label}
          </T>
        </Part>
      ))}
      {name.map(([word, x, bad], i) => (
        <Part key={word} at={0.55 + i * 0.1} y={62}>
          <T x={x} y={81} fontSize={56} fontWeight={900} letterSpacing={-2.5} fill={c.navy} bad={bad}>
            {word}
          </T>
        </Part>
      ))}
      <Part y={100} at={0.6}>
        <T x={19} y={line[2]} fontSize={12} fontWeight={600} fill={c.navy} bad={line[1]}>
          {line[0]}
        </T>
      </Part>
      <Part y={192}>
        <rect x={18} y={180} width={96} height={30} rx={15} fill={c.red} />
        <T x={66} y={199.5} fontSize={12.5} fontWeight={700} fill={c.cream} textAnchor="middle" bad={button[1]}>
          {button[0]}
        </T>
      </Part>
      {picture(c)}
      <Part at={0.25} loose={0.25} y={246}>
        <rect x={-6} y={222} width={372} height={54} fill={c.navy} />
      </Part>
      {dates.map(([date, what, bad], i) => (
        <Part key={date} y={246}>
          <T x={18 + i * 118} y={242} fontSize={12} fontWeight={800} fill={c.brass}>
            {date}
          </T>
          <T x={18 + i * 118} y={257} fontSize={11} fontWeight={500} fill={c.cream} bad={bad}>
            {what}
          </T>
        </Part>
      ))}
    </>
  ),
  [
    {
      picture: trombone,
      logo: `${dots([26.5, 25, 3])}M27.5 25V14l7 3v3l-5 -2v7z`,
      words: ['trombone', 'trombone trombone', 'no'],
      menu: [['Gigs', 139], ['Records', 177], ['Lessons', 236], ['Say hello', 294]],
      name: [['Theo', 16, 'Trom'], ['Marsh', 157, 'bone']],
      line: ['Trombone for weddings, funerals and quiet Tuesdays.', 'Trombone trombone trombone, and trombone.', 103],
      button: ['Book Theo', 'No'],
      dates: [['Fri 14', 'The Low Note', 'trombone'], ['Sat 22', 'Brass & Beans', 'trombone'], ['Sun 30', 'Gran’s garden', 'trombone']],
    },
    {
      picture: hat,
      logo: spark(29, 21, 8.5),
      words: ['gone', 'poof', '(vanished)', 'not here'],
      menu: [['Tricks', 138], ['Rabbits', 184], ['Posters', 239], ['Say hello', 294]],
      name: [['Great', 16, 'Gone'], ['Alonzo', 166, 'Poof']],
      line: ['Retired. Still vanishes at parties.', 'Now you see it. That was it.', 103],
      button: ['Find Alonzo', 'Gone'],
      dates: [['1974', 'First rabbit', 'vanished'], ['2011', 'Last rabbit', 'vanished'], ['Since', 'Naps, mostly', 'vanished']],
    },
    {
      picture: hive,
      logo: 'M29 14l6 3.5v7l-6 3.5l-6 -3.5v-7z',
      words: ['no', 'No.', 'still no', 'no bees'],
      menu: [['Honey', 157], ['Hives', 206], ['Visits', 250], ['Say hello', 294]],
      name: [['Ingrid’s', 16, 'No.'], ['Bees', 217, 'No.']],
      line: ['Small farm. Forty thousand staff.', 'No. No. No. No. No. No.', 107],
      button: ['Order honey', 'No'],
      dates: [['Sat 12', 'Open hive day', 'no'], ['Sun 20', 'Honey market', 'no'], ['Daily', 'Bees', 'no']],
    },
  ] as const,
);

// ---- To-do list ---------------------------------------------------------------------

/** Six jobs each, and what the list makes of them. */
const LISTS = [
  {
    words: ['tomorrow', 'later', 'after lunch', 'in March', 'soon'],
    tasks: [
      ['Make a list', 'Tomorrow'],
      ['Find a nicer pen', 'Later'],
      ['Look at the list', 'Look away'],
      ['Report the bug', 'Report it in March'],
      ['Meet on Tuesday', 'Meet some Tuesday'],
      ['Start', 'Soon'],
    ],
  },
  {
    words: ['dishes', 'more dishes', 'dishes (3)', 'done?', 'undone'],
    tasks: [
      ['Water the fern', 'More dishes'],
      ['Ring Gran back', 'Dishes (2)'],
      ['Dishes', 'Dishes, dishes, dishes'],
      ['Find the other sock', 'Dishes (final)'],
      ['Return the library book', 'undefined'],
      ['Cancel the gym', 'Dishes, again'],
    ],
  },
  {
    words: ['it came back', 'again', 'still blue', 'undone'],
    tasks: [
      ['Lift the red box', 'Lift it again'],
      ['Lift the blue box', 'Still the blue box'],
      ['Oil the big hook', 'It came back'],
      ['Wave at the ferry', 'The ferry is back'],
      ['Count the boxes', 'Count them again'],
      ['Put the hook down', 'Pick the hook up'],
    ],
  },
] as const;

export const todo = product(
  {
    green: CONTRACTS.todo.accent,
    pine: '#0f4a36',
    moss: '#1c6349',
    paper: '#f7fbf2',
    ink: '#17352b',
    line: '#dbe8dc',
    coral: '#ff7d68',
    sun: '#ffcf56',
    blue: '#7cc0ff',
  },
  (c, { tasks }) => (
    <>
      <Part at={0.4} glitch={['color', 'dead']} loose={0.2}>
        <rect width={360} height={270} fill={c.paper} />
      </Part>
      <Part at={0.3} loose={0.25} glitch={['rotate', 'shift', 'color', 'stretch']}>
        <rect x={-6} y={-6} width={120} height={282} fill={c.pine} />
        <circle cx={0} cy={270} r={74} fill={c.moss} />
      </Part>
      <Part y={26}>
        <T x={18} y={32} fontSize={14} fontWeight={600} fill={c.green} bad="Someday">
          Thursday
        </T>
      </Part>
      <Part y={64} at={0.6}>
        <T x={17} y={90} fontSize={66} fontWeight={900} letterSpacing={-3} fill={c.paper} bad="??">
          14
        </T>
      </Part>
      {Array.from({ length: 6 }, (_, i) => (
        <Part key={i} y={160} glitch={['shift', 'rotate', 'drop', 'dead', 'stretch']}>
          <Idle move="tick" every={11} from={-3 - i * 0.6} finale>
            <path d={arc(57, 158, 32, i / 6 + 0.018, (i + 1) / 6 - 0.018)} stroke={c.green} strokeWidth={11} fill="none" />
          </Idle>
        </Part>
      ))}
      <Part at={1} y={158} glitch={['off']}>
        <Idle move="tick" every={11} from={-6.7} finale>
          <path d="M43 159l10 10l19 -22" stroke={c.sun} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Idle>
      </Part>
      <Part at={0.96} y={222}>
        <T x={57} y={222} fontSize={13} fontWeight={700} fill={c.paper} textAnchor="middle" bad="0 of -6">
          All done
        </T>
      </Part>
      <Part y={32} at={0.45}>
        <T x={132} y={42} fontSize={26} fontWeight={800} letterSpacing={-0.5} fill={c.ink} bad="March">
          Today
        </T>
      </Part>
      <Part y={33}>
        <circle cx={328} cy={33} r={14} fill={c.green} />
        <path d="M321 33h14M328 26v14" stroke={c.pine} strokeWidth={3.5} strokeLinecap="round" />
      </Part>
      <Part at={0.2} loose={0.4} glitch={['rotate', 'dead', 'color', 'shift']}>
        <path d={[0, 1, 2, 3, 4].map((i) => `M132 ${93.5 + i * 33}H342`).join('')} stroke={c.line} strokeWidth={1.5} />
      </Part>
      {tasks.flatMap(([label, bad], i) => {
        const y = 60 + i * 33;
        const who = 'MJTMJT'[i]!;
        const beat = { every: 11, from: -3 - i * 0.6, finale: true };
        return [
          <Part key={`b${i}`} y={y + 17}>
            <rect x={132} y={y + 7} width={20} height={20} rx={6} fill={c.line} />
            <Idle move="tick" {...beat}>
              <rect x={132} y={y + 7} width={20} height={20} rx={6} fill={c.green} />
              <path d={`M137 ${y + 17.5}l3.8 3.8l7 -8`} stroke={c.pine} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Idle>
          </Part>,
          <Part key={`l${i}`} y={y + 17}>
            <T x={162} y={y + 22} fontSize={14} fontWeight={600} fill={c.ink} bad={bad}>
              {label}
            </T>
          </Part>,
          <Part key={`w${i}`} y={y + 17}>
            <circle cx={333} cy={y + 17} r={9} fill={[c.coral, c.sun, c.blue][i % 3]} />
            <T x={333} y={y + 21} fontSize={10.5} fontWeight={800} fill={c.ink} textAnchor="middle">
              {who}
            </T>
          </Part>,
        ];
      })}
    </>
  ),
  LISTS,
);
