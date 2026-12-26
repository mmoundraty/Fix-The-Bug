import { CONTRACTS } from '@/game/config/contracts';
import { dots, Idle, Part, product, rects, T } from './kit';

// ---- Agent platform: a small crew passing work along -------------------------------------

export const agentPlatform = product(
  {
    wall: '#efe4ff',
    floor: '#d3bbf8',
    board: '#3b2768',
    slot: '#513a86',
    accent: CONTRACTS.agent_platform.accent,
    cream: '#fff9ef',
    ink: '#26173f',
    sun: '#ffd35e',
    mint: '#6fe0b2',
    coral: '#ff8e7a',
    blue: '#74b8ff',
  },
  (c) => {
    // One hat each, so the crew can be told apart: bulb, hard hat, monocle, bow tie, cap.
    const crew = [
      ['Plan', c.sun, 'Delegate'],
      ['Build', c.coral, 'Delegate'],
      ['Check', c.mint, 'Meet'],
      ['Review', c.accent, 'Meet'],
      ['Ship', c.blue, 'You do it'],
    ] as const;
    const notes = [
      [0, 0, c.sun],
      [0, 1, c.coral],
      [0, 2, c.mint],
      [1, 0, c.blue],
      [1, 1, c.sun],
      [2, 0, c.coral],
      [2, 1, c.accent],
      [3, 0, c.mint],
      [3, 1, c.sun],
      [3, 2, c.blue],
      [3, 3, c.coral],
    ] as const;
    return (
      <>
        <Part at={0.45} glitch={['color', 'dead']} loose={0.1}>
          <rect width={360} height={270} fill={c.wall} />
          <rect y={176} width={360} height={94} fill={c.floor} />
        </Part>
        <Part at={0.35} loose={0.35} y={54}>
          <path d={rects(6, [12, 10, 336, 88])} fill={c.board} />
          <path d={rects(4, [18, 32, 78, 60], [100, 32, 78, 60], [182, 32, 78, 60], [264, 32, 78, 60])} fill={c.slot} />
        </Part>
        {['Ideas', 'Doing', 'Checking', 'Done'].map((title, i) => (
          <Part key={title} y={22}>
            <T x={20 + i * 82} y={26} fontSize={11.5} fontWeight={800} fill={c.cream} bad={['Meetings', 'Meetings', 'Meetings', 'No'][i]}>
              {title}
            </T>
          </Part>
        ))}
        {notes.map(([col, i, fill]) => {
          const [x, y] = [23 + col * 82 + (i % 2) * 36, 37 + Math.floor(i / 2) * 27];
          return (
            <Part key={`${col} ${i}`} y={y + 11}>
              <path d={`M${x} ${y}h32v17l-6 6h-26z`} fill={fill} />
              <path d={`M${x + 5} ${y + 7}h20M${x + 5} ${y + 13}h13`} stroke={c.ink} strokeWidth={2} strokeLinecap="round" opacity={0.55} />
            </Part>
          );
        })}
        {crew.map(([job, color], i) => {
          const x = 44 + i * 68;
          return (
            <Part key={job} y={150} at={0.6} stray={i === 1 ? 'translate(44px, 4px) rotate(-10deg)' : i === 2 ? 'translate(-10px, 2px) rotate(12deg)' : undefined}>
              <Idle move="bob" every={1.8} from={i * 0.7} by="-3px">
                <path d={rects(9, [x - 17, 154, 34, 40])} fill={color} />
                <path d={`M${x - 15} 164l-9 18M${x + 15} 164l9 18`} stroke={color} strokeWidth={6} strokeLinecap="round" />
                <path d={rects(10, [x - 21, 122, 42, 33])} fill={c.cream} />
                <path d={rects(7, [x - 16, 128, 32, 21])} fill={c.ink} />
                <path d={dots([x - 7, 137, 2.8], [x + 7, 137, 2.8])} fill={color} />
                <path d={`M${x - 4} 143q4 3.5 8 0`} stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" />
                {
                  [
                    <path key={0} d={`${dots([x, 109, 7])}M${x - 3} 114h6v8h-6z`} fill={c.sun} />,
                    <path key={1} d={`M${x - 18} 124a18 16 0 0 1 36 0h5v4h-46v-4z`} fill={c.sun} />,
                    <path key={2} d={`M${x + 7} 130a7.5 7.5 0 1 1 -.1 0M${x + 14} 141l6 12`} stroke={c.sun} strokeWidth={2.5} fill="none" />,
                    <path key={3} d={`M${x} 160l-9 -5v11zl9 -5v11z`} fill={c.sun} />,
                    <path key={4} d={`M${x - 17} 124a17 13 0 0 1 34 0h9v4h-43z`} fill={c.board} />,
                  ][i]
                }
              </Idle>
            </Part>
          );
        })}
        <Part at={0.4} loose={0.4} y={206} glitch={['rotate', 'drop', 'color', 'dead', 'shift']}>
          <rect x={-8} y={188} width={376} height={8} fill={c.accent} />
          <rect x={-8} y={196} width={376} height={22} fill={c.board} />
        </Part>
        {crew.map(([job, color, bad], i) => (
          <Part key={job} y={207}>
            <T x={44 + i * 68} y={211} fontSize={11.5} fontWeight={800} textAnchor="middle" fill={color} bad={bad}>
              {job}
            </T>
          </Part>
        ))}
        <Part at={0.3} loose={0.4} y={246}>
          <path d={rects(6, [12, 226, 336, 38])} fill={c.cream} />
        </Part>
        <Part y={245} at={0.8}>
          <T x={22} y={250} fontSize={13} fontWeight={900} fill={c.ink} bad="Run away">
            Run 128
          </T>
        </Part>
        {crew.map(([job, color], i) => (
          <Part key={job} y={245}>
            <path d={rects(4, [[84, 236, 26, 8], [104, 248, 60, 8], [158, 236, 34, 8], [186, 248, 28, 8], [208, 236, 22, 8]][i] as [number, number, number, number])} fill={color} />
          </Part>
        ))}
        <Part y={245} at={0.92}>
          <T x={338} y={250} fontSize={12} fontWeight={700} textAnchor="end" fill={c.ink} bad="1 meeting, since April">
            4 s, 0 meetings
          </T>
        </Part>
        {[0, 1, 2, 3].map((i) => {
          const x = 76 + i * 68;
          return (
            <Part key={i} at={0.94 + i * 0.02} y={180} glitch={['drop', 'rotate', 'flip', 'double']}>
              <Idle move="lap" every={14} from={((x + 30) / 420) * 14} by={`${-x - 30}px`} to={[390 - x, 0]} finale>
                <path d={rects(2.5, [x - 13, 170, 26, 18])} fill={c.cream} />
                <path d={`M${x - 11} 172l11 8l11 -8`} stroke={[c.coral, c.blue, c.sun, c.mint][i]} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Idle>
            </Part>
          );
        })}
      </>
    );
  },
  [{ words: ['in a meeting', 'delegated', 'ask a human', 'on holiday'] }],
);

// ---- Operating system: a desktop, and whoever lives in it -----------------------------------

const DESKTOP = {
  sky: CONTRACTS.operating_system.accent,
  mint: CONTRACTS.operating_system.accent,
  dawn: '#c9f5dd',
  hill: '#54c794',
  grove: '#36a579',
  deep: '#123d38',
  page: '#fbf8ee',
  line: '#d9d6c4',
  sun: '#ffd166',
  coral: '#ff7d66',
  blue: '#6ab7ff',
  white: '#ffffff',
  ink: '#14302c',
  label: '#14302c',
};
type DesktopInk = Record<keyof typeof DESKTOP, string>;

const door = (c: DesktopInk) => (
  <>
    <path d={rects(3, [84, 152, 54, 78])} fill={c.deep} />
    <path d={rects(1.5, [89, 157, 44, 73])} fill={c.coral} />
    <path d={rects(2, [95, 203, 32, 21])} fill="none" stroke={c.deep} strokeWidth={2} opacity={0.4} />
    <circle cx={126} cy={192} r={3.5} fill={c.sun} />
    <path d={dots([103, 174, 5.5], [119, 174, 5.5])} fill={c.white} />
    <Idle move="blink" every={3.6}>
      <path d={dots([104, 174, 2.6], [120, 174, 2.6])} fill={c.ink} />
    </Idle>
    <path d="M104 185q7 7 14 0" stroke={c.ink} strokeWidth={2.5} strokeLinecap="round" fill="none" />
    <path d={rects(2, [82, 227, 58, 5])} fill={c.sun} />
  </>
);
const astronaut = (c: DesktopInk) => (
  <Idle move="bob" every={3.6} by="-4px">
    <path d={rects(4, [82, 196, 60, 30])} fill={c.blue} />
    <path d="M89 230V212C89 201 98 197 112 197S135 201 135 212V230z" fill={c.coral} />
    <path d={rects(2, [102, 209, 20, 12])} fill={c.white} />
    <path d={dots([107, 215, 2], [112, 215, 2], [117, 215, 2])} fill={c.grove} />
    <circle cx={112} cy={178} r={25} fill={c.deep} />
    <circle cx={112} cy={178} r={22} fill={c.white} />
    <path d={rects(11, [96, 166, 32, 24])} fill={c.deep} />
    <Idle move="blink" every={4}>
      <path d={dots([106, 176, 2.6], [118, 176, 2.6])} fill={c.mint} />
    </Idle>
    <path d="M108 183q4 3.5 8 0" stroke={c.mint} strokeWidth={2} strokeLinecap="round" fill="none" />
  </Idle>
);
const penguin = (c: DesktopInk) => (
  <Idle move="sway" every={2.8} by="4deg" origin="112px 226px">
    <path d="M89 226C84 196 92 158 112 158S140 196 135 226z" fill={c.ink} />
    <path d="M96 226C93 204 100 184 112 184S131 204 128 226z" fill={c.white} />
    <path d="M99 178a7 7 0 0 1 13 -3a7 7 0 0 1 13 3q0 7 -13 9q-13 -2 -13 -9z" fill={c.white} />
    <path d="M106 180h12l-6 8zM94 228q8 -8 14 0zM116 228q8 -8 14 0z" fill={c.sun} />
    <Idle move="blink" every={3.6}>
      <path d={dots([106.5, 174.5, 2.3], [117.5, 174.5, 2.3])} fill={c.ink} />
    </Idle>
  </Idle>
);

export const operatingSystem = product(
  DESKTOP,
  (c, who) => {
    const win = (x: number, y: number, w: number, h: number, title: string, bad: string, at: number) => [
      <Part key={`${title} w`} y={y + h / 2} loose={0.7} at={at}>
        <path d={rects(5, [x + 4, y + 5, w, h])} fill={c.deep} opacity={0.35} />
        <path d={rects(5, [x, y, w, h])} fill={c.deep} />
        <rect x={x + 2} y={y + 17} width={w - 4} height={h - 19} rx={3} fill={c.page} />
      </Part>,
      <Part key={`${title} t`} y={y + 9} at={at}>
        <T x={x + 8} y={y + 12.5} fontSize={11} fontWeight={700} fill={c.white} bad={bad}>
          {title}
        </T>
      </Part>,
      <Part key={`${title} b`} y={y + 9}>
        <path d={dots([x + w - 32, y + 9, 3.5], [x + w - 21, y + 9, 3.5])} fill={c.sun} />
        <circle cx={x + w - 10} cy={y + 9} r={3.5} fill={c.coral} />
      </Part>,
    ];
    const folder = (x: number, y: number, fill: string) => <path d={`M${x} ${y + 2}q0 -2 2 -2h8l3 3h13q2 0 2 2v14q0 2 -2 2h-24q-2 0 -2 -2z`} fill={fill} />;
    return (
      <>
        <Part at={0.5} glitch={['color']} loose={0.1}>
          <rect width={360} height={270} fill={c.sky} />
          <path d={who.dawn} fill={c.dawn} />
        </Part>
        <Part at={0.35} loose={0.5} y={220}>
          <path d="M0 196Q70 160 150 200T360 186V270H0z" fill={c.hill} />
        </Part>
        <Part at={0.3} loose={0.5} y={236}>
          <path d="M0 232Q120 196 220 224T360 216V270H0z" fill={c.grove} />
        </Part>
        {(
          [
            ['Files', folder(15, 18, c.sun)],
            ['Notes', <path key={1} d="M18 73h22v16l-6 6h-16zM21.5 79h15v2h-15zm0 5h15v2h-15z" fillRule="evenodd" fill={c.white} />],
            ['Paint', <path key={2} d="M29 126c-9 0 -14 5 -14 11s6 11 13 11c4 0 1 -5 5 -5h5c4 0 5 -3 5 -6c0 -7 -6 -11 -14 -11zm-6 6a2.5 2.5 0 1 1 0 5a2.5 2.5 0 0 1 0 -5zm8 -3a2.5 2.5 0 1 1 0 5a2.5 2.5 0 0 1 0 -5z" fillRule="evenodd" fill={c.coral} />],
            ['Bin', <path key={3} d="M20 179h18l-2 19h-14zM17 174h24v3h-24zM25 171h8v3h-8z" fill={c.label} />],
          ] as const
        ).map(([label, icon], i) => (
          <Part key={label} y={34 + i * 53}>
            {icon}
            <T x={29} y={51 + i * 53} fontSize={10} fontWeight={700} textAnchor="middle" fill={c.label} bad={who.icons[i]}>
              {label}
            </T>
          </Part>
        ))}

        {win(62, 14, 146, 122, 'Files', 'Files (not responding)', 0.45)}
        {who.folders.map((label, i) => {
          const [x, y] = [73 + (i % 3) * 46, 38 + Math.floor(i / 3) * 43];
          return (
            <Part key={label} y={y + 14}>
              {folder(x, y, [c.sun, c.sun, c.blue, c.sun, c.sun, c.blue][i]!)}
              <T x={x + 14} y={y + 32} fontSize={9.5} fontWeight={600} textAnchor="middle" fill={c.ink} bad="undefined">
                {label}
              </T>
            </Part>
          );
        })}

        {win(218, 14, 132, 118, 'Monitor', 'Mirror', 0.55)}
        <Part y={56}>
          <rect x={226} y={38} width={116} height={38} rx={3} fill={c.deep} />
          <path d="M229 68l10 -5l9 3l9 -14l9 9l10 -4l10 6l9 -12l10 7l9 -3l9 6l9 -2" stroke={c.mint} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
        </Part>
        {who.monitor.map(([label, use, bad], i) => (
          <Part key={label} y={90 + i * 15}>
            <path d={`M228 ${95.5 + i * 15}H340`} stroke={c.line} strokeWidth={1.5} />
            <T x={229} y={91 + i * 15} fontSize={10.5} fontWeight={600} fill={c.ink}>
              {label}
            </T>
            <T x={339} y={91 + i * 15} fontSize={10.5} fontWeight={800} textAnchor="end" fill={c.grove} bad={bad}>
              {use}
            </T>
          </Part>
        ))}

        <Part y={158} at={0.85}>
          <path d={rects(6, [256, 142, 96, 38])} fill={c.white} />
          <path d={rects(3, [263, 149, 7, 24])} fill={c.blue} />
          <T x={276} y={158} fontSize={10.5} fontWeight={800} fill={c.ink} bad={who.news[1]}>
            {who.news[0]}
          </T>
        </Part>
        <Part y={171}>
          <T x={276} y={171} fontSize={9.5} fontWeight={500} fill={c.ink} bad={who.more[1]}>
            {who.more[0]}
          </T>
        </Part>

        {win(78, 122, 168, 112, 'Welcome', 'Error', 0.75)}
        <Part y={186} at={0.96} glitch={['flip', 'drop', 'stretch', 'color']}>
          {who.mascot(c)}
        </Part>
        <Part y={158} at={1} glitch={['scramble', 'flip']}>
          <T x={147} y={166} fontSize={16.5} fontWeight={900} letterSpacing={-0.3} fill={c.ink} bad={who.hello[1]}>
            {who.hello[0]}
          </T>
        </Part>
        <Part y={180}>
          <T x={147} y={181} fontSize={10.5} fontWeight={500} fill={c.ink} bad={who.calm[1]}>
            {who.calm[0]}
          </T>
        </Part>
        {(
          [
            ['OK', 147, 32, 'No'],
            ['Also OK', 184, 53, 'Not OK'],
          ] as const
        ).map(([label, x, w, bad]) => (
          <Part key={label} y={204}>
            <path d={rects(4, [x, 194, w, 24])} fill={c.grove} />
            <path d={rects(4, [x, 192, w, 23])} fill={c.mint} />
            <T x={x + w / 2} y={207.5} fontSize={11} fontWeight={800} textAnchor="middle" fill={c.ink} bad={bad}>
              {label}
            </T>
          </Part>
        ))}

        <Part at={0.25} loose={0.3} y={257} glitch={['rotate', 'shift', 'color', 'dead']}>
          <rect x={-6} y={244} width={372} height={32} fill={c.deep} />
        </Part>
        <Part y={257}>
          <path d={rects(4, [6, 248, 54, 18])} fill={c.mint} />
          <T x={33} y={261} fontSize={11} fontWeight={800} textAnchor="middle" fill={c.ink} bad="Stop">
            Start
          </T>
        </Part>
        {[c.sun, c.blue, c.coral].map((fill, i) => (
          <Part key={fill} y={257}>
            <path d={rects(4, [68 + i * 24, 248, 18, 18])} fill={fill} />
            <path d={rects(1, [73 + i * 24, 268, 8, 2])} fill={c.white} />
          </Part>
        ))}
        <Part y={257}>
          <path d="M268 254q8 -7 16 0l-2.5 2.5q-5.5 -5 -11 0zM272.5 258.5q3.5 -3 7 0l-3.5 4z" fill={c.white} />
        </Part>
        <Part y={257}>
          <path d="M292 252h18v3h2v4h-2v3h-18z" fill={c.white} />
          <path d={rects(0, [294, 254, 11, 6])} fill={c.grove} />
        </Part>
        <Part y={257} at={0.9}>
          <T x={352} y={261} fontSize={11.5} fontWeight={700} textAnchor="end" fill={c.white} bad="25:-3">
            10:42
          </T>
        </Part>
        <Part y={214} at={0.7}>
          <Idle move="shuttle" every={7} to={[-68, -4]}>
            <path d="M232 204l0 17l4 -4l4 7l3.5 -2l-4 -7h6z" fill={c.white} stroke={c.ink} strokeWidth={1.5} strokeLinejoin="round" />
          </Idle>
        </Part>
      </>
    );
  },
  [
    {
      words: ['more windows', 'window', 'OK OK OK', 'undefined', 'draughty'],
      colors: { sky: '#86c5f4', dawn: '#cfe8fb', hill: '#7fd07a', grove: '#4fae5c', deep: '#16395c', ink: '#132a40', label: '#132a40' },
      dawn: dots([300, 172, 48]),
      icons: ['Window', 'Window', 'Window', 'More windows'],
      folders: ['Work', 'Taxes', 'Doors', 'Old', 'Older', 'Doors 2'],
      monitor: [['Kernel', '2%', '900%'], ['Hinges', '7%', 'squeak'], ['Printer', 'calm', 'why']],
      news: ['Window shut', 'Windows open'],
      more: ['Only the one.', 'All 4,096 of them.'],
      mascot: door,
      hello: ['Come on in.', 'Error: fine'],
      calm: ['Nothing to restart.', 'Closing opens more'],
    },
    {
      words: ['restart?', 'hold it', 'no air', 'later', 'gasp'],
      colors: { sky: '#2a3163', dawn: '#6ab7ff', hill: '#a5abc9', grove: '#7d84a8', deep: '#151b3d', ink: '#171d40', label: '#f1f4ff' },
      dawn: dots([300, 188, 30], [66, 8, 1.2], [214, 8, 1.4], [213, 150, 1.4], [252, 190, 1.2], [350, 146, 1.4], [70, 150, 1.4], [58, 190, 1.2], [354, 60, 1.2], [262, 138, 1.2]),
      icons: ['Air', 'Air', 'Air', 'Space'],
      folders: ['Work', 'Moss', 'Rocks', 'Old', 'Older', 'Rocks 2'],
      monitor: [['Kernel', '2%', '900%'], ['Oxygen', '21%', 'soon'], ['Toilet', 'calm', 'why']],
      news: ['Airlock shut', 'Airlock ajar'],
      more: ['Both sides of it.', 'One side of it.'],
      mascot: astronaut,
      hello: ['Breathe in.', 'Hold it.'],
      calm: ['The air is on.', 'Restarting the air'],
    },
    {
      words: ['Bin', 'undefined', 'restart?', 'OK OK OK', 'load-bearing'],
      dawn: dots([300, 172, 48]),
      icons: ['Bin', 'Bin', 'Bin', 'Bin (load-bearing)'],
      folders: ['Work', 'Taxes', 'Fish', 'Old', 'Older', 'Fish 2'],
      monitor: [['Kernel', '2%', '900%'], ['Penguin', '7%', 'more'], ['Printer', 'calm', 'why']],
      news: ['Printer found', 'Printer lost'],
      more: ['It forgives you.', 'It is behind you'],
      mascot: penguin,
      hello: ['All is well.', 'Error: fine'],
      calm: ['Nothing to restart.', 'Restarting (3 of -1)'],
    },
  ] as const,
);

// ---- Enterprise suite: everything, at once --------------------------------------------------------

const NAV = ['Ledger', 'Payroll', 'Assets', 'Forms', 'Form forms', 'Approvals', 'Synergies', 'Regrets', 'Archive', 'Archive 2', 'Misc'];
/** A slice of a ring, as an area. Angles in turns. */
const slice = (x: number, y: number, outer: number, inner: number, from: number, to: number) => {
  const p = (t: number, r: number) => `${(x + Math.sin(t * Math.PI * 2) * r).toFixed(1)} ${(y - Math.cos(t * Math.PI * 2) * r).toFixed(1)}`;
  return `M${p(from, outer)}A${outer} ${outer} 0 0 1 ${p(to, outer)}L${p(to, inner)}A${inner} ${inner} 0 0 0 ${p(from, inner)}z`;
};

const OUTPUT = [14, 22, 18, 24, 19, 30, 27, 34, 29, 36, 32, 43];

export const enterprise = product(
  {
    page: '#f4eee2',
    paper: '#fffdf7',
    navy: '#2c3a59',
    slate: '#46587f',
    tan: '#e4d8c2',
    ink: '#352c2a',
    accent: CONTRACTS.enterprise.accent,
    accentLo: '#d98338',
    green: '#4fb286',
    red: '#e0604f',
    blue: '#5b93d6',
    plum: '#9b7bc4',
    sun: '#f5c451',
    skin: '#d9a27c',
  },
  (c, { name, ledger, joke }) => {
    const swatch = [c.accent, c.blue, c.green, c.plum, c.sun];
    const people = [
      ['Dana', c.red, c.ink],
      ['Lou', c.green, c.accentLo],
      ['Also Dana', c.red, c.ink],
      ['Legal', c.plum, c.sun],
    ] as const;
    return (
      <>
        <Part at={0.45} glitch={['color', 'dead']} loose={0.1}>
          <rect width={360} height={270} fill={c.page} />
        </Part>
        <Part at={0.25} loose={0.2} y={8} glitch={['rotate', 'shift', 'color', 'drop']}>
          <rect x={-6} y={-6} width={372} height={22} fill={c.navy} />
        </Part>
        <Part y={8}>
          <T x={8} y={11.5} fontSize={10} fontWeight={800} fill={c.accent} bad={name[1]}>
            {name[0]}
          </T>
        </Part>
        <Part y={8}>
          <T x={352} y={11.5} fontSize={9} fontWeight={500} textAnchor="end" fill={c.paper} bad="nobody knows">
            40,112 people online
          </T>
        </Part>
        <Part y={23}>
          <T x={8} y={26} fontSize={9} fontWeight={600} fill={c.ink} xmlSpace="preserve" bad="File   File   File   File   File   File   File">
            File   Edit   Reorg   Approve   Escalate   Synergise   Blame   Help
          </T>
        </Part>
        {swatch.map((fill, g) => (
          <Part key={fill} y={41} at={0.4}>
            <path d={rects(3, ...[0, 1, 2].map((i) => [8 + g * 70 + i * 21, 32, 19, 18] as const))} fill={fill} />
            <path
              d={[0, 1, 2]
                .map((i) => {
                  const x = 8 + g * 70 + i * 21;
                  return ['M5 5h9v2h-9zM5 9h9v2h-9zM5 13h6v2h-6z', 'M5 10h3v5h-3zM9 6h3v9h-3zM13 8h2v7h-2z', 'M5 9h9l-4.5 5zM8 4h3v5h-3z'][(i + g) % 3]!.replace(/M(\d+\.?\d*) (\d+)/g, (_, a, b) => `M${x + Number(a)} ${31 + Number(b)}`);
                })
                .join('')}
              fill={c.navy}
            />
          </Part>
        ))}
        <Part at={0.3} loose={0.3} y={156} glitch={['rotate', 'shift', 'color', 'stretch', 'drop']}>
          <rect x={-4} y={56} width={70} height={201} fill={c.tan} />
          <path d={rects(1, ...NAV.map((_, i) => [5, 63 + i * 17.5, 6, 6] as const))} fill={c.slate} />
        </Part>
        {NAV.map((label, i) => (
          <Part key={label} y={66 + i * 17.5}>
            <T x={14.5} y={69.5 + i * 17.5} fontSize={9} fontWeight={i === 5 ? 900 : 500} fill={c.ink} bad={i === 4 ? 'Form form forms' : undefined}>
              {label}
            </T>
          </Part>
        ))}
        {(
          [
            ['Revenue', '$4.2M', '$NaN'],
            ['Synergy', '112%', 'low?'],
            ['Morale', '61%', '-61%'],
            ['Forms', '9,204', '∞'],
          ] as const
        ).map(([label, value, bad], i) => {
          const x = 69 + i * 72;
          return (
            <Part key={label} y={70}>
              <rect x={x} y={56} width={69} height={30} fill={c.paper} />
              <rect x={x} y={56} width={3} height={30} fill={swatch[i]} />
              <T x={x + 8} y={66} fontSize={8.5} fontWeight={500} fill={c.slate}>
                {label}
              </T>
              <T x={x + 8} y={81} fontSize={15} fontWeight={900} fill={c.ink} bad={bad}>
                {value}
              </T>
            </Part>
          );
        })}
        <Part y={124} at={0.4} loose={0.6}>
          <rect x={69} y={90} width={141} height={72} fill={c.paper} />
          <path d="M75 106H204M75 122H204M75 138H204M75 154H204" stroke={c.tan} strokeWidth={1} />
          <T x={75} y={101} fontSize={9} fontWeight={800} fill={c.ink} bad="Output by horoscope">
            Output by quarter
          </T>
        </Part>
        {[0, 1, 2, 3].map((q) => (
          <Part key={q} y={138}>
            <path d={rects(0, ...[0, 1, 2].map((i) => [78 + q * 32 + i * 8.5, 154 - OUTPUT[q * 3 + i]!, 7, OUTPUT[q * 3 + i]!] as const))} fill={swatch[q]} />
          </Part>
        ))}
        <Part y={124}>
          <path d="M80 134L98 128L114 131L132 120L148 122L166 112L182 114L200 104" stroke={c.red} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        </Part>
        <Part y={124} at={0.4} loose={0.6}>
          <rect x={214} y={90} width={140} height={72} fill={c.paper} />
        </Part>
        {(
          [
            [0, 0.38],
            [0.38, 0.62],
            [0.62, 0.82],
            [0.82, 1],
          ] as const
        ).map(([a, b], i) => (
          <Part key={a} y={126}>
            <path d={slice(250, 126, 27, 14, a, b - 0.012) + rects(1, [286, 104 + i * 13, 7, 7])} fill={swatch[i]} />
            <T x={297} y={110.5 + i * 13} fontSize={8.5} fontWeight={500} fill={c.ink} bad="Other">
              {['Meetings', 'Emails', 'Forms', 'Work'][i]!}
            </T>
          </Part>
        ))}
        <Part y={171} at={0.4}>
          <rect x={69} y={166} width={141} height={73} fill={c.paper} />
          <rect x={69} y={166} width={141} height={12} fill={c.slate} />
          <T x={74} y={175} fontSize={8.5} fontWeight={700} fill={c.paper}>
            {ledger[0]![0]}
          </T>
          <T x={192} y={175} fontSize={8.5} fontWeight={700} textAnchor="end" fill={c.paper}>
            {ledger[0]![1]}
          </T>
        </Part>
        {ledger.slice(1).map(([label, spend], i) => (
          <Part key={label} y={187 + i * 14}>
            <T x={74} y={190 + i * 14} fontSize={8.5} fontWeight={500} fill={c.ink}>
              {label}
            </T>
            <T x={192} y={190 + i * 14} fontSize={8.5} fontWeight={700} textAnchor="end" fill={c.ink}>
              {spend}
            </T>
            <circle cx={202} cy={187 + i * 14} r={3} fill={[c.green, c.green, c.sun, c.red][i]} />
          </Part>
        ))}
        <Part y={176} at={0.5} loose={0.6}>
          <rect x={214} y={166} width={140} height={73} fill={c.paper} />
          <path d="M240 194H330" stroke={c.tan} strokeWidth={4} />
        </Part>
        <Part y={174}>
          <T x={220} y={176.5} fontSize={9} fontWeight={800} fill={c.ink} bad="Form to approve form 27-B">
            Form 27-B needs a yes from
          </T>
        </Part>
        {people.map(([name, shirt, hair], i) => {
          const x = 233 + i * 34;
          return (
            <Part key={name} y={194}>
              <path d={`M${x - 10} 204q0 -9 10 -9t10 9z`} fill={shirt} />
              <circle cx={x} cy={189} r={6.5} fill={c.skin} />
              <path d={`M${x - 7} 190q-1 -10 7 -10t7 10q-3 -5 -7 -5t-7 5z`} fill={hair} />
              <Idle move="tick" every={10} from={4.6 - i * 0.8} finale>
                <path d={`${dots([x + 9, 201, 5.5])}M${x + 5.5} 201l2.8 3.2l5 -5l-1.3 -1.3l-3.6 3.7l-1.5 -1.9z`} fill={c.green} fillRule="evenodd" />
              </Idle>
            </Part>
          );
        })}
        {[0, 1].map((i) => (
          <Part key={i} y={248}>
            <path
              d={rects(2, ...([[69, 243, 60, 5], [120, 250, 52, 5], [176, 243, 30, 5], [200, 250, 40, 5], [246, 243, 56, 5], [290, 250, 64, 5]] as const).filter((_, n) => n % 2 === i))}
              fill={i ? c.blue : c.accent}
            />
          </Part>
        ))}
        <Part at={0.35} loose={0.3} y={264} glitch={['rotate', 'shift', 'color']}>
          <rect x={-6} y={258} width={372} height={18} fill={c.navy} />
        </Part>
        <Part y={264}>
          <T x={8} y={267.5} fontSize={8.5} fontWeight={500} fill={c.accent} bad={joke[1]}>
            {joke[0]}
          </T>
        </Part>
        <Part at={1} y={222} glitch={['flip', 'dead', 'scramble']} loose={0.6}>
          <Idle move="stamp" every={10} from={4.6} finale>
            <g transform="rotate(-6 284 225)">
              <path d={rects(4, [229, 214, 110, 22])} fill={c.paper} stroke={c.red} strokeWidth={2.5} />
              <T x={284} y={231} fontSize={17.5} fontWeight={900} letterSpacing={1} textAnchor="middle" fill={c.red} bad="PENDING">
                APPROVED
              </T>
            </g>
          </Idle>
        </Part>
      </>
    );
  },
  [
    {
      words: ['pending', 'TBD', 'nobody knows', 'synergy?', 'escalated'],
      name: ['Synergy One', 'Synergy None'],
      ledger: [['What it does', 'Sure?'], ['Ledgers', 'yes'], ['Payroll', 'yes'], ['Synergy', 'mostly'], ['The rest', 'ask Lou']],
      joke: ['Forty thousand people use this. One of them knows why.', 'Does anybody know what this is for?'],
    },
    {
      words: ['pending', 'see form', 'Form form', 'a form', 'escalated'],
      colors: { navy: '#34493f', slate: '#587062', tan: '#dcdcc2', page: '#f1f0e2' },
      name: ['Department of Departments', 'Department of Forms'],
      ledger: [['Department of', 'Spend'], ['Departments', '$81,200'], ['Chairs', '$12,940'], ['Chair policy', '$66,010'], ['Finance', 'ask them']],
      joke: ['Week 53 of 52. Approvals of approvals are awaiting approval.', 'This form was created by approving the last one.'],
    },
    {
      words: ['merged', 'see rival', 'TBD', 'both', 'per the news'],
      colors: { navy: '#4a2c56', slate: '#775483', tan: '#e8d6de', page: '#f7eef0' },
      name: ['Consolidated Everything', 'Consolidated Rivals'],
      ledger: [['Company', 'Owned by'], ['Us', 'them'], ['Them', 'us'], ['The rival', 'both'], ['Canteen', 'nobody']],
      joke: ['Both companies now report to each other. It is going well.', 'The merger has merged with the other merger.'],
    },
  ] as const,
);
