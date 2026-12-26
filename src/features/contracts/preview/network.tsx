import type { ReactNode } from 'react';
import { CONTRACTS } from '@/game/config/contracts';
import { dots, Idle, Part, product, rects, T } from './kit';

// ---- Social network: who is in the feed depends on whose it is -----------------------------

const FEED = {
  sky: CONTRACTS.social.accent,
  navy: '#1c3d63',
  page: '#eef6fc',
  white: '#ffffff',
  ink: '#1b2c42',
  mute: '#6d86a1',
  line: '#cfe0ee',
  coral: '#ff6b5e',
  leaf: '#7cc46d',
  leafLo: '#4f9a52',
  bark: '#8a5c41',
  robin: '#f57f48',
  feather: '#8b7362',
  cream: '#fff1da',
  sun: '#ffd35e',
};
type FeedInk = Record<keyof typeof FEED, string>;
/** A face in a round frame, in four colours. */
type Face = (x: number, y: number, r: number, look: readonly [back: string, body: string, third: string, fourth: string]) => ReactNode;

/** A bird from the shoulders up, facing right: feathers, bill, eye. */
const bird: Face = (x, y, r, [back, body, bill, eye]) => (
  <>
    <circle cx={x} cy={y} r={r} fill={back} />
    <path d={`M${x - r * 0.66} ${y + r * 0.75}C${x - r * 0.8} ${y - r * 0.9} ${x + r * 0.5} ${y - r * 0.9} ${x + r * 0.45} ${y - r * 0.1}C${x + r * 0.42} ${y + r * 0.3} ${x + r * 0.6} ${y + r * 0.5} ${x + r * 0.66} ${y + r * 0.75}A${r} ${r} 0 0 1 ${x - r * 0.66} ${y + r * 0.75}z`} fill={body} />
    <path d={`M${x + r * 0.42} ${y - r * 0.38}l${r * 0.52} ${r * 0.24}l${-r * 0.52} ${r * 0.18}z`} fill={bill} />
    <circle cx={x + r * 0.08} cy={y - r * 0.26} r={r * 0.12} fill={eye} />
  </>
);
/** A person: shirt, skin, hair. */
const person: Face = (x, y, r, [back, shirt, skin, hair]) => (
  <>
    <circle cx={x} cy={y} r={r} fill={back} />
    <path d={`M${x - r * 0.8} ${y + r * 0.6}Q${x} ${y - r * 0.05} ${x + r * 0.8} ${y + r * 0.6}A${r} ${r} 0 0 1 ${x - r * 0.8} ${y + r * 0.6}z`} fill={shirt} />
    <circle cx={x} cy={y - r * 0.1} r={r * 0.42} fill={skin} />
    <path d={`M${x - r * 0.5} ${y + r * 0.05}C${x - r * 0.68} ${y - r * 0.85} ${x + r * 0.68} ${y - r * 0.85} ${x + r * 0.5} ${y + r * 0.05}Q${x + r * 0.36} ${y - r * 0.32} ${x - r * 0.08} ${y - r * 0.34}Q${x - r * 0.38} ${y - r * 0.3} ${x - r * 0.5} ${y + r * 0.05}z`} fill={hair} />
  </>
);

// Each photo is a picture frame full of scenery, what stands in it, the star, and the star's eyes.
const FRAME = [54, 75, 192, 124] as const;
const robinPhoto = (c: FeedInk) => (
  <>
    <Part at={0.55} loose={0.25} box={FRAME} glitch={['missing', 'rotate', 'color', 'flip']}>
      <rect x={54} y={75} width={192} height={124} rx={6} fill={c.sky} />
      <path d={dots([72, 101, 8], [83, 96, 11], [96, 101, 8], [208, 130, 6], [217, 127, 8], [227, 130, 6])} fill={c.white} />
      <path d="M54 172Q110 140 160 170T246 160V193a6 6 0 0 1 -6 6H60a6 6 0 0 1 -6 -6z" fill={c.leaf} />
    </Part>
    <Part at={0.65} y={178}>
      <path d="M54 180C96 172 150 188 246 170V180C160 196 100 182 54 190z" fill={c.bark} />
      <path d="M74 178c-10 -8 -8 -18 -2 -22c8 6 8 16 2 22zM218 176c0 -12 8 -18 16 -18c0 10 -6 18 -16 18zM84 186c4 -4 14 -4 18 2c-6 6 -14 4 -18 -2z" fill={c.leafLo} />
    </Part>
    <Part at={0.97} y={138} glitch={['drop', 'flip', 'stretch', 'dead']}>
      <Idle move="bob" every={2.4} by="-3px">
        <path d="M120 156L88 172L96 178L128 168z" fill={c.feather} />
        <path d="M112 152C108 122 128 102 150 102C172 102 180 118 178 138C176 162 160 176 142 176C124 176 114 168 112 152z" fill={c.feather} />
        <path d="M150 114C166 108 180 118 178 138C176 160 162 172 150 170C140 160 140 122 150 114z" fill={c.robin} />
        <path d="M134 172C142 164 162 160 168 164C162 173 152 177 142 176z" fill={c.cream} />
        <path d="M114 138C128 130 142 140 144 156C132 166 118 160 114 138z" fill={c.bark} />
        <path d="M177 118L192 124L177 129z" fill={c.ink} />
      </Idle>
      <path d="M142 176v9M153 175v9" stroke={c.ink} strokeWidth={2.5} strokeLinecap="round" />
    </Part>
    <Part at={0.9} y={118}>
      <Idle move="blink" every={3.8}>
        <circle cx={164} cy={118} r={4} fill={c.ink} />
        <circle cx={165.5} cy={116.5} r={1.3} fill={c.white} />
      </Idle>
    </Part>
  </>
);
const binPhoto = (c: FeedInk) => (
  <>
    <Part at={0.55} loose={0.25} box={FRAME} glitch={['missing', 'rotate', 'color', 'flip']}>
      <rect x={54} y={75} width={192} height={124} rx={6} fill={c.sky} />
      <path d={`${Array.from({ length: 11 }, (_, i) => `M${56 + i * 17.3} 180V121l7.5 -8l7.5 8v59z`).join('')}M54 131H246v7H54zM54 158H246v7H54z`} fill={c.cream} />
      <path d="M54 176Q150 168 246 176V193a6 6 0 0 1 -6 6H60a6 6 0 0 1 -6 -6z" fill={c.leaf} />
    </Part>
    <Part at={0.65} y={160}>
      <path d={dots([134, 190, 7], [172, 190, 7])} fill={c.ink} />
      <path d="M121 134H183L176 190H128z" fill={c.leafLo} />
      <path d={rects(4, [115, 127, 74, 12])} fill={c.navy} />
      <path d="M138 147v34M152 147v34M166 147v34" stroke={c.navy} strokeWidth={3} strokeLinecap="round" />
    </Part>
    <Part at={0.97} y={109} glitch={['drop', 'flip', 'stretch', 'dead']}>
      <Idle move="sway" every={3} by="14deg" origin="170px 125px">
        <path d="M168 124q18 2 17 -14q-1 -9 5 -12" stroke={c.robin} strokeWidth={6} strokeLinecap="round" fill="none" />
      </Idle>
      <path d="M134 128C130 111 138 104 138 95L136 83L146 88H156L166 83L164 95C164 104 176 111 172 128z" fill={c.robin} />
      <path d="M151 101l-3 -3h6zM146 128v-8M156 128v-8" stroke={c.cream} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill={c.cream} />
    </Part>
    <Part at={0.9} y={94}>
      <Idle move="blink" every={3.2}>
        <path d={dots([145, 94, 2.4], [157, 94, 2.4])} fill={c.ink} />
      </Idle>
    </Part>
  </>
);
const plantPhoto = (c: FeedInk) => {
  const mate = (x: number, shirt: string, skin: string, hair: string, cut: string) => (
    <>
      <path d={`M${x - 30} 199C${x - 30} 172 ${x - 18} 164 ${x} 164S${x + 30} 172 ${x + 30} 199z`} fill={shirt} />
      <path d={`M${x - 6} 152h12v14q-6 6 -12 0z${dots([x, 141, 16])}`} fill={skin} />
      <path d={cut} fill={hair} />
      <path d={`M${x - 5} 147q5 5 10 0`} stroke={c.ink} strokeWidth={2} strokeLinecap="round" fill="none" />
      <path d={dots([x - 6, 140, 1.8], [x + 6, 140, 1.8])} fill={c.ink} />
    </>
  );
  return (
    <>
      <Part at={0.55} loose={0.25} box={FRAME} glitch={['missing', 'rotate', 'color', 'flip']}>
        <rect x={54} y={75} width={192} height={124} rx={6} fill={c.sun} />
        <path d={Array.from({ length: 9 }, (_, i) => `M${59 + i * 21} 75h15l-7.5 14z`).join('')} fill={c.coral} />
      </Part>
      <Part at={0.65} y={164}>
        {mate(90, c.navy, c.bark, c.ink, 'M73 140C70 116 110 116 107 140Q100 128 90 128T73 140z')}
        {mate(210, c.leafLo, c.cream, c.robin, 'M192 158C186 112 234 112 228 158L222 156C226 140 218 130 210 130S194 140 198 156z')}
      </Part>
      <Part at={0.97} y={146} glitch={['drop', 'flip', 'stretch', 'dead']}>
        <Idle move="sway" every={3.4} by="4deg" origin="150px 166px">
          <path d="M150 168C128 158 118 134 126 114C142 124 150 142 150 168C150 142 158 124 174 114C182 134 172 158 150 168z" fill={c.leafLo} />
          <path d="M150 166C138 140 140 116 150 98C160 116 162 140 150 166z" fill={c.leaf} />
        </Idle>
        <path d="M130 170H170L165 199H135z" fill={c.coral} />
        <path d={rects(3, [126, 163, 48, 11])} fill={c.robin} />
        <path d="M145 187q5 4.5 10 0" stroke={c.ink} strokeWidth={2} strokeLinecap="round" fill="none" />
      </Part>
      <Part at={0.9} y={181}>
        <Idle move="blink" every={3.8}>
          <path d={dots([143, 181, 2.2], [157, 181, 2.2])} fill={c.ink} />
        </Idle>
      </Part>
    </>
  );
};

export const social = product(
  FEED,
  (c, who) => {
    const { face } = who;
    const crowd = who.crowd(c);
    const [host, guest] = [crowd[0]!, crowd[1]!];
    return (
      <>
        <Part at={0.45} glitch={['color', 'dead']} loose={0.1}>
          <rect width={360} height={270} fill={c.page} />
        </Part>
        <Part at={0.3} loose={0.3} glitch={['rotate', 'shift', 'color', 'drop']}>
          <rect x={-6} y={-6} width={50} height={282} fill={c.navy} />
        </Part>
        <Part y={22}>
          <path d={who.logo[0]} fill={c.sky} />
          <path d={who.logo[1]} fill={c.navy} />
        </Part>
        {[
          'M13 73v-10l9 -8l9 8v10h-6v-7h-6v7z',
          'M20 91a8 8 0 1 0 0 16a8 8 0 0 0 4.5 -1.4l5 5l2.5 -2.5l-5 -5A8 8 0 0 0 20 91zm0 3.5a4.5 4.5 0 1 1 0 9a4.5 4.5 0 0 1 0 -9z',
          'M22 128c7 0 7 6 7 10l3 4H12l3 -4c0 -4 0 -10 7 -10zm-3 16h6a3 3 0 0 1 -6 0z',
          'M12 168h20v3l-10 6l-10 -6zm0 6l10 6l10 -6v9H12z',
        ].map((d, i) => (
          <Part key={d} y={64 + i * 37}>
            <path d={d} fill={i ? c.line : c.white} />
          </Part>
        ))}
        <Part y={127}>
          <circle cx={31} cy={129} r={6} fill={c.coral} />
          <T x={31} y={132.5} fontSize={9} fontWeight={900} textAnchor="middle" fill={c.white} bad="∞">
            2
          </T>
        </Part>
        {crowd.map(([name, look], i) => (
          <Part key={name} y={24}>
            <circle cx={70 + i * 39} cy={21} r={15.5} fill={i < 3 ? c.sky : c.line} />
            {face(70 + i * 39, 21, 13, look)}
          </Part>
        ))}
        <Part y={57}>{face(65, 57, 11, host[1])}</Part>
        <Part y={53}>
          <T x={82} y={56} fontSize={12} fontWeight={800} fill={c.ink} bad={who.nobody}>
            {who.author}
          </T>
        </Part>
        <Part y={65}>
          <T x={82} y={67.5} fontSize={9.5} fontWeight={500} fill={c.mute} bad={who.place[1]}>
            {who.place[0]}
          </T>
        </Part>
        {who.photo(c)}
        <Part y={92} at={0.7}>
          <path d={rects(8.5, [240 - who.tag[1], 82, who.tag[1], 17])} fill={c.navy} />
          <T x={240 - who.tag[1] / 2} y={94.5} fontSize={10} fontWeight={700} textAnchor="middle" fill={c.white} bad={who.nobody}>
            {who.tag[0]}
          </T>
        </Part>
        <Part y={214}>
          <Idle move="pulse" every={1.6} by="1.14">
            <path d="M65 222C52 213 55 204 61 204Q65 204 65 208Q65 204 69 204C75 204 78 213 65 222z" fill={c.coral} />
          </Idle>
        </Part>
        <Part at={1} y={214} glitch={['scramble']}>
          <T x={80} y={217.5} fontSize={12} fontWeight={800} fill={c.ink} bad="-1 likes">
            1,204
          </T>
        </Part>
        <Part y={214}>
          <path d="M128 206h12q4 0 4 4v4q0 4 -4 4h-6l-5 5v-5q-5 0 -5 -4v-4q0 -4 4 -4z" fill={c.sky} />
          <T x={149} y={217.5} fontSize={12} fontWeight={800} fill={c.ink}>
            88
          </T>
        </Part>
        <Part y={236}>
          <T x={56} y={238} fontSize={12} fontWeight={500} fill={c.ink} bad={who.caption[1]}>
            {who.caption[0]}
          </T>
        </Part>
        <Part y={258} loose={0.6}>
          <path d="M54 250H246" stroke={c.line} strokeWidth={2} />
          {face(65, 266, 11, guest[1])}
          <T x={82} y={267} fontSize={12} fontWeight={800} fill={c.ink} bad={`${who.nobody}, again`}>
            {who.next}
          </T>
        </Part>
        <Part at={0.35} loose={0.4} glitch={['rotate', 'shift', 'color', 'stretch']}>
          <rect x={256} y={-6} width={110} height={282} fill={c.white} />
        </Part>
        <Part y={20}>
          <T x={267} y={24} fontSize={11.5} fontWeight={800} fill={c.ink} bad={who.near[1]}>
            {who.near[0]}
          </T>
        </Part>
        {crowd.slice(2).map(([name, look], i) => {
          const y = 46 + i * 29;
          return [
            <Part key={`${name} a`} y={y}>
              {face(277, y, 10.5, look)}
              <T x={292} y={y + 4} fontSize={11} fontWeight={600} fill={c.ink} bad={who.short}>
                {name}
              </T>
            </Part>,
            <Part key={`${name} f`} y={y}>
              <path d={rects(8, [328, y - 8, 24, 16])} fill={i ? c.sky : c.line} />
              <path d={i ? `M336 ${y}h8M340 ${y - 4}v8` : `M335.5 ${y}l3 3l6 -6`} stroke={c.navy} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Part>,
          ];
        })}
        <Part y={138}>
          <T x={267} y={143} fontSize={12} fontWeight={800} fill={c.ink}>
            {who.talk}
          </T>
        </Part>
        {who.tags.map((tag, i) => (
          <Part key={tag} y={160 + i * 17}>
            <T x={267} y={161 + i * 17} fontSize={11} fontWeight={600} fill={c.leafLo} bad={`#${who.short.toLowerCase()}`}>
              {tag}
            </T>
          </Part>
        ))}
        <Part at={0.8} y={234}>
          <path d={rects(6, [265, 212, 86, 46])} fill={c.navy} />
          <T x={274} y={232} fontSize={15} fontWeight={900} fill={c.white} bad={who.online[2]}>
            {who.online[0]}
          </T>
          <T x={274} y={247} fontSize={10} fontWeight={500} fill={c.sky}>
            {who.online[1]}
          </T>
          <Idle move="pulse" every={2} by="1.4">
            <circle cx={340} cy={225} r={4} fill={c.leaf} />
          </Idle>
        </Part>
      </>
    );
  },
  [
    {
      words: ['Gary', 'Gary?', 'Gary Gary', 'friends with Gary'],
      colors: { navy: '#27564a', page: '#f1f6ec', line: '#cfe0d0', mute: '#6f8a7c' },
      nobody: 'Gary',
      short: 'Gary',
      logo: ['M9 21L22 9L35 21V36H9z', dots([18, 25, 2], [26, 25, 2]) + rects(1, [15, 30, 14, 2.5])],
      face: person,
      crowd: (c: FeedInk) => [
        ['Pam', [c.sun, c.coral, c.cream, c.bark]],
        ['Dev', [c.leaf, c.navy, c.bark, c.ink]],
        ['Gus', [c.robin, c.white, c.cream, c.mute]],
        ['Lena', [c.sky, c.sun, c.bark, c.ink]],
        ['Tilly', [c.cream, c.leafLo, c.cream, c.robin]],
      ] as const,
      author: 'Pam at 14',
      place: ['Elm Row, 4 min ago', 'a friend of Gary'],
      photo: binPhoto,
      tag: ['Bin', 40],
      caption: ['Whose bin is this? Be honest.', 'Gary likes this. So does Gary.'],
      next: 'Dev at 9',
      near: ['Neighbours', 'People you Gary'],
      talk: 'Curtain news',
      tags: ['#thebin', '#parking', '#whoisgary'],
      online: ['48', 'peeking now', 'only Gary'],
    },
    {
      words: ['long beak', 'longer beak', 'beak: 4 cm', 'a pigeon'],
      nobody: 'Longest beak',
      short: 'Beak',
      logo: ['M11 26C10 14 20 8 27 13L35 15L28 19C28 29 20 33 12 31L8 35z', dots([25, 16.5, 1.7])],
      face: bird,
      crowd: (c: FeedInk) => [
        ['Maud', [c.sun, c.navy, c.coral, c.white]],
        ['Otto', [c.leaf, c.white, c.robin, c.ink]],
        ['Bea', [c.coral, c.sun, c.navy, c.ink]],
        ['Finch', [c.sky, c.robin, c.navy, c.ink]],
        ['Ines', [c.cream, c.leafLo, c.robin, c.white]],
      ] as const,
      author: 'Maud Finch',
      place: ['Low Meadow, 4 min ago', 'Beak: 1.4 cm, sorry'],
      photo: robinPhoto,
      tag: ['Robin', 60],
      caption: ['He came back. Same branch.', 'Sorted by beak length'],
      next: 'Otto Wren',
      near: ['Nearby birders', 'Nearby beaks'],
      talk: 'Heard today',
      tags: ['#dawnchorus', '#bigbeak', '#notapigeon'],
      online: ['312', 'birders online', 'by beak'],
    },
    {
      words: ['potted plant', 'a fern', 'plant', 'needs water', 'plant?'],
      colors: { navy: '#5d2f5b', page: '#fbf2f1', line: '#ecd6da', mute: '#96758a' },
      nobody: 'Potted plant',
      short: 'Plant',
      logo: ['M22 11L38 18L22 25L6 18zM12 23v6q10 6 20 0v-6l-10 4.5z', 'M35 19.5h1.5v10h-1.5z'],
      face: person,
      crowd: (c: FeedInk) => [
        ['Mo', [c.sky, c.navy, c.bark, c.ink]],
        ['Chet', [c.sun, c.coral, c.cream, c.bark]],
        ['Nell', [c.coral, c.leafLo, c.cream, c.robin]],
        ['Stacy', [c.leaf, c.white, c.bark, c.ink]],
        ['Brad', [c.line, c.sky, c.cream, c.sun]],
      ] as const,
      author: 'Mo Pike',
      place: ['School gym, June 1998', 'Tagged: potted plant'],
      photo: plantPhoto,
      tag: ['Class of ’98', 72],
      caption: ['We have not changed. It has.', '42 potted plants, all smiling'],
      next: 'Chet Vane',
      near: ['Also there', 'Also plants'],
      talk: 'Remember?',
      tags: ['#98forever', '#thatdance', '#stillsorry'],
      online: ['207', 'people found', '1 plant'],
    },
  ] as const,
);

// ---- Chatbot: a robot at a desk, and a conversation that gets somewhere --------------------

const DESK = {
  violet: CONTRACTS.chatbot.accent,
  violetLo: '#7f72e6',
  night: '#28214f',
  paper: '#f6f3ff',
  white: '#ffffff',
  line: '#dcd4fb',
  steel: '#ece9fb',
  steelLo: '#c3bbec',
  mint: '#6ee6b8',
  sun: '#ffd35e',
  coral: '#ff8a76',
  mute: '#8379b0',
};
type DeskInk = Record<keyof typeof DESK, string>;

const antenna = (c: DeskInk) => (
  <>
    <path d="M64 104V90" stroke={c.steelLo} strokeWidth={5} />
    <Idle move="pulse" every={2.2} by="1.2">
      <circle cx={64} cy={85} r={7} fill={c.sun} />
    </Idle>
  </>
);
const conductorCap = (c: DeskInk) => (
  <>
    <path d="M26 104C16 84 38 76 64 76S112 84 102 104z" fill={c.night} />
    <path d="M26 98H102V106H26z" fill={c.coral} />
    <path d="M22 105H106Q100 115 64 115T22 105z" fill={c.night} />
    <circle cx={64} cy={91} r={6} fill={c.sun} />
  </>
);
const planet = (c: DeskInk) => (
  <>
    <path d="M64 104V94" stroke={c.steelLo} strokeWidth={5} />
    <Idle move="sway" every={5} by="14deg">
      <g transform="rotate(-18 64 84)">
        <ellipse cx={64} cy={84} rx={19} ry={5.5} fill="none" stroke={c.sun} strokeWidth={3} />
        <circle cx={64} cy={84} r={11} fill={c.coral} />
        <path d="M45 84a19 5.5 0 0 0 38 0" fill="none" stroke={c.sun} strokeWidth={3} />
      </g>
    </Idle>
  </>
);

export const chatbot = product(
  DESK,
  (c, who) => {
    /** A speech bubble with its tail at the bottom, on the side of whoever is talking. */
    const bubble = (x: number, y: number, w: number, h: number, mine = false) =>
      mine
        ? `M${x + 11} ${y}h${w - 22}a11 11 0 0 1 11 11v${h - 11}h${11 - w}a11 11 0 0 1 -11 -11v${22 - h}a11 11 0 0 1 11 -11z`
        : `M${x + 11} ${y}h${w - 22}a11 11 0 0 1 11 11v${h - 22}a11 11 0 0 1 -11 11h${11 - w}v${11 - h}a11 11 0 0 1 11 -11z`;
    return (
      <>
        <Part at={0.4} glitch={['color', 'dead']} loose={0.1}>
          <rect x={120} width={240} height={270} fill={c.paper} />
        </Part>
        <Part at={0.45} glitch={['color', 'stretch', 'shift']} loose={0.2}>
          <rect x={-6} y={-6} width={134} height={282} fill={c.violet} />
          <circle cx={64} cy={146} r={56} fill={c.violetLo} />
        </Part>
        <Part y={28}>
          <T x={16} y={36} fontSize={24} fontWeight={900} letterSpacing={-0.5} fill={c.night} bad={who.name[1]}>
            {who.name[0]}
          </T>
        </Part>
        <Part y={50}>
          <T x={17} y={52.5} fontSize={10} fontWeight={600} fill={c.night} bad={who.desk[1]}>
            {who.desk[0]}
          </T>
        </Part>
        <Part y={236} at={0.5} loose={0.6}>
          <path d="M8 272V224C8 200 24 188 46 188H82C104 188 120 200 120 224V272z" fill={c.steelLo} />
          <path d="M50 188h28l-14 20z" fill={c.steel} />
        </Part>
        <Part y={210}>
          <path d="M64 196l7 8l-4 34l-3 6l-3 -6l-4 -34z" fill={c.coral} />
        </Part>
        <Part y={232}>
          <path d={rects(3, [78, 218, 36, 15])} fill={c.white} />
          <T x={96} y={229} fontSize={9.5} fontWeight={800} textAnchor="middle" fill={c.night} bad="Hello my">
            {who.name[0]}
          </T>
        </Part>
        <Part y={144} at={0.55} loose={0.7}>
          <path d={rects(18, [20, 104, 88, 78])} fill={c.steel} />
          <path d={rects(4, [12, 128, 11, 28], [105, 128, 11, 28])} fill={c.coral} />
          <path d={rects(13, [30, 114, 68, 56])} fill={c.night} />
        </Part>
        <Part y={90} at={0.7}>
          {who.hat(c)}
        </Part>
        <Part y={164}>
          <path d="M111 154q0 22 -22 23" stroke={c.steelLo} strokeWidth={4} fill="none" />
          <circle cx={87} cy={177} r={4.5} fill={c.coral} />
        </Part>
        <Part y={134} at={0.93} glitch={['shift', 'rotate', 'stretch', 'dead', 'color']}>
          <Idle move="blink" every={4.2}>
            <path d={rects(5, [45, 125, 11, 17], [72, 125, 11, 17])} fill={c.mint} />
          </Idle>
        </Part>

        <Part y={27}>
          <path d={bubble(346 - who.first[1], 13, who.first[1], 28, true)} fill={c.night} />
          <T x={346 - who.first[1] / 2} y={31} fontSize={11.5} fontWeight={600} textAnchor="middle" fill={c.white}>
            {who.first[0]}
          </T>
        </Part>
        <Part y={62} at={0.8} glitch={['scramble', 'shift', 'rotate']} loose={0.6}>
          <path d={bubble(138, 49, who.reply[2], 28)} fill={c.line} />
          <T x={150} y={67} fontSize={11.5} fontWeight={600} fill={c.night} bad={who.reply[1]}>
            {who.reply[0]}
          </T>
        </Part>
        <Part y={118} at={0.6} loose={0.8}>
          <path d={rects(9, [138, 83, 190, 72])} fill={c.steelLo} />
          <path d={rects(8, [140, 85, 186, 68])} fill={c.white} />
        </Part>
        <Part y={101}>
          <path d={rects(6, [149, 92, 32, 20])} fill={c.coral} />
          <T x={165} y={106.5} fontSize={14} fontWeight={900} textAnchor="middle" fill={c.night} bad={who.sign[1]}>
            {who.sign[0]}
          </T>
        </Part>
        <Part y={101}>
          <T x={188} y={106} fontSize={12} fontWeight={700} fill={c.night} bad={who.goal[1]}>
            {who.goal[0]}
          </T>
        </Part>
        <Part y={101} at={0.9}>
          <T x={317} y={106} fontSize={13} fontWeight={900} textAnchor="end" fill={c.night} bad={who.wait[1]}>
            {who.wait[0]}
          </T>
        </Part>
        <Part y={128}>
          <path d="M160 129H306" stroke={c.violet} strokeWidth={4} strokeLinecap="round" />
        </Part>
        {[160, 208, 257, 306].map((x, i) => (
          <Part key={x} y={129}>
            <circle cx={x} cy={129} r={5.5} fill={i === 3 ? c.coral : c.white} stroke={c.violetLo} strokeWidth={2.5} />
          </Part>
        ))}
        <Part y={144}>
          <T x={150} y={147} fontSize={9.5} fontWeight={500} fill={c.mute}>
            {who.ends[0]}
          </T>
        </Part>
        <Part y={144}>
          <T x={317} y={147} fontSize={9.5} fontWeight={500} textAnchor="end" fill={c.mute} bad={who.ends[2]}>
            {who.ends[1]}
          </T>
        </Part>
        <Part at={0.96} y={128} glitch={['drop', 'flip', 'dead', 'shift']}>
          <Idle move="shuttle" every={9} to={[131, 0]}>
            <path d={who.ride[0]} fill={c.sun} />
            <path d={who.ride[1]} fill={c.night} />
          </Idle>
        </Part>
        <Part y={174}>
          <path d={bubble(346 - who.second[1], 161, who.second[1], 27, true)} fill={c.night} />
          <T x={346 - who.second[1] / 2} y={178.5} fontSize={11.5} fontWeight={600} textAnchor="middle" fill={c.white}>
            {who.second[0]}
          </T>
        </Part>
        <Part y={208} at={0.97} glitch={['scramble', 'shift']} loose={0.5}>
          <path d={bubble(138, 194, who.answer[2], 28)} fill={c.line} />
          <T x={150} y={212} fontSize={11.5} fontWeight={600} fill={c.night} bad={who.answer[1]}>
            {who.answer[0]}
          </T>
        </Part>
        <Part y={246} at={0.35} loose={0.6}>
          <path d={rects(13, [138, 233, 178, 26])} fill={c.white} />
          <path d={rects(12, [139.5, 234.5, 175, 23])} fill="none" stroke={c.line} strokeWidth={2.5} />
        </Part>
        <Part y={246}>
          <T x={151} y={250} fontSize={11.5} fontWeight={500} fill={c.mute} bad={who.ask}>
            {`Ask ${who.name[0]} anything`}
          </T>
        </Part>
        <Part y={246}>
          <circle cx={334} cy={246} r={13} fill={c.violet} />
          <path d="M328 247l12 -6l-4 12l-3 -5z" fill={c.night} />
        </Part>
        {/* The same mouth, the other way up. */}
        <Part at={1} y={155} glitch={[]} stray="rotate(180deg)">
          <path d="M52 151q12 12 24 0" stroke={c.mint} strokeWidth={5} strokeLinecap="round" fill="none" />
        </Part>
      </>
    );
  },
  [
    {
      words: ['I am sorry.', 'So sorry.', 'Goodbye.', 'click'],
      name: ['Harold', 'Herald'],
      desk: ['Helpful Support', 'Sorry Support'],
      hat: antenna,
      first: ['Where is my parcel?', 135],
      reply: ['On its way. Look.', 'I am sorry. Bye.', 120],
      sign: ['XL', 'XS'],
      goal: ['Blue teapot', 'An apology'],
      wait: ['9 min', 'never'],
      ends: ['Depot', 'Your door', 'A door'],
      ride: ['M161 134v-12q0 -3 3 -3h13v15zM178 122h5l5 6v6h-10z', rects(1, [180, 124, 4, 4]) + dots([167, 135, 3], [182, 135, 3])],
      second: ['Is it in one piece?', 119],
      answer: ['One piece, yes.', 'Must go. Bye.', 108],
      ask: 'Harold hung up',
    },
    {
      words: ['Walk.', 'on foot', 'Keep walking.', 'left, right, left'],
      colors: { steel: '#fff0cf', steelLo: '#e2c48c' },
      name: ['Rhoda', 'Road'],
      desk: ['City Transit Desk', 'Walking desk'],
      hat: conductorCap,
      first: ['Which bus to the museum?', 162],
      reply: ['The 14, from Stop B.', 'I am sorry. Walk.', 138],
      sign: ['14', '//'],
      goal: ['Museum Hill', 'On foot'],
      wait: ['6 min', '6 days'],
      ends: ['Stop B', 'The museum', 'Good luck'],
      ride: [rects(3, [161, 119, 26, 15]), rects(1, [164, 122, 6, 5], [172, 122, 6, 5], [180, 122, 5, 5]) + dots([167, 135, 3], [181, 135, 3])],
      second: ['Is it on time?', 98],
      answer: ['For once, yes.', 'You could walk.', 106],
      ask: 'Have you tried walking?',
    },
    {
      words: ['Any ideas?', 'You tell me.', 'What would you do?', 'hmm'],
      colors: { steel: '#d4f3ec', steelLo: '#97d2c6' },
      name: ['Tilda', 'Tilde'],
      desk: ['Museum of Tomorrow', 'Museum of Um'],
      hat: planet,
      first: ['Where is the future?', 136],
      reply: ['Second floor, left.', 'Any ideas?', 121],
      sign: ['L2', 'L?'],
      goal: ['Hall of Soon', 'Hall of Um'],
      wait: ['2 min', '2099'],
      ends: ['You', 'The future', 'Last Tuesday'],
      ride: [rects(7, [159, 118, 29, 14]), rects(3, [169, 121, 15, 6]) + rects(1, [165, 134, 17, 2])],
      second: ['Is it any good?', 105],
      answer: ['Better than now.', 'Is it? Advise me.', 117],
      ask: 'Please advise Tilda',
    },
  ] as const,
);

// ---- Cloud platform: the world, awake --------------------------------------------------------

// The world in dots, one character per dot.
const WORLD = [
  '......xxx..xxxxxx.........................x.........',
  '...xxxxxxxx.xxxx........xx....x..xxxxxxxxxxxxxxx....',
  '.xxxxxxxxxxx.xx.......xxxx.xxxxxxxxxxxxxxxxxxxxxx...',
  '..xxxxxxxxxx........x.xxxxxxxxxxxxxxxxxxxxxxxx.x....',
  '....xxxxxxxxx......xxxxxxxxxxxxxxxxxxxxxxxxx........',
  '....xxxxxxxx.......xxxx.xxxxxxxxxxxxxxxxxxx.x.......',
  '.....xxxxxx........xx..x.xxxxxxxxxxxxxxxx.xx........',
  '......xxx.x.......xxxxxxx.xxxxx.xxxxxxxx............',
  '.......xxx........xxxxxxxxxxxx..xxx.xxx.x...........',
  '.........xxx.......xxxxxxxxxx....x...xx..x..........',
  '..........xxxxx.....xxxxxxxxx........x..xx..........',
  '..........xxxxxxx.....xxxxxx..........xxx.xxx.......',
  '...........xxxxxx.....xxxxxx.............x..x.......',
  '...........xxxxx......xxxxx.x.............xxxxx.....',
  '............xxxx.......xxxx.x...........xxxxxxxx....',
  '............xxx........xxx..............xxxxxxxx....',
  '............xx..........x................x...xx.....',
  '............xx...............................x...x..',
  '............x....................................x..',
];
const land = WORLD.flatMap((row, y) => Array.from(row, (ch, x) => (ch === 'x' ? rects(0, [16 + x * 6.4, 48 + y * 7, 3.6, 3.6]) : ''))).join('');

const REGIONS = [
  [62, 80],
  [104, 146],
  [156, 66],
  [178, 122],
  [242, 104],
  [291, 82],
  [296, 154],
] as const;
const LINKS = [
  [0, 2],
  [0, 1],
  [2, 3],
  [2, 4],
  [4, 5],
  [4, 6],
  [1, 3],
] as const;

const REQUESTS = [16, 22, 19, 27, 24, 31, 26, 34, 30, 37, 33, 39];

export const cloud = product(
  {
    night: '#0f1d3a',
    deep: '#0a142a',
    land: '#335488',
    line: '#4f7cb8',
    sky: CONTRACTS.cloud.accent,
    ok: '#5fe39b',
    white: '#eef7ff',
    mute: '#9db9dd',
    sun: '#ffd35e',
    // Only ever seen as a wrong colour.
    coral: '#ff7d69',
  },
  (c, { name, badge, regions, lost, load, nap, pill }) => (
    <>
      <Part at={0.5} glitch={['color', 'dead']} loose={0.1}>
        <rect width={360} height={270} fill={c.night} />
      </Part>
      <Part at={0.4} loose={0.3} y={110} glitch={['flip', 'rotate', 'color', 'stretch', 'shift']}>
        <path d={land} fill={c.land} />
      </Part>
      <Part y={22}>
        <path d={dots([22, 26, 6], [30, 20, 9], [40, 25, 7]) + rects(0, [22, 24, 18, 8])} fill={c.sky} />
        <path d={badge[0]} fill={c[badge[1]]} />
      </Part>
      <Part y={22}>
        <T x={54} y={28} fontSize={14.5} fontWeight={800} fill={c.white} bad={name[1]}>
          {name[0]}
        </T>
      </Part>
      {LINKS.map(([a, b], i) => {
        const [[x1, y1], [x2, y2]] = [REGIONS[a], REGIONS[b]];
        return (
          <Part key={i} y={(y1 + y2) / 2} at={0.6}>
            <path d={`M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 - 34} ${x2} ${y2}`} stroke={c.line} strokeWidth={2} fill="none" />
          </Part>
        );
      })}
      {REGIONS.map(([x, y], i) => (
        <Part key={x} y={y} stray={`translate(${178 - x}px, ${112 - y + (i - 3) * 5}px)`}>
          <Idle move="ping" every={3.6} from={i * 0.8}>
            <circle cx={x} cy={y} r={7} fill="none" stroke={c.ok} strokeWidth={2} />
          </Idle>
          <circle cx={x} cy={y} r={5.5} fill={c.ok} />
          <T x={x + (i === 5 ? 11 : -11)} y={y + (i === 4 ? 14 : 4)} fontSize={10} fontWeight={700} textAnchor={i === 5 ? 'start' : 'end'} fill={c.white} bad={lost}>
            {regions[i]!}
          </T>
        </Part>
      ))}
      <Part at={0.3} loose={0.3} y={230} glitch={['rotate', 'shift', 'color', 'stretch', 'drop']}>
        <rect x={-6} y={194} width={372} height={82} fill={c.deep} />
      </Part>
      <Part y={210}>
        <T x={16} y={213} fontSize={10} fontWeight={600} fill={c.mute} bad={load}>
          Servers
        </T>
      </Part>
      {[0, 1, 2, 3].map((g) => (
        <Part key={g} y={236} glitch={['drop', 'rotate', 'dead', 'stretch', 'flip', 'double']}>
          <path d={rects(2, ...[0, 1, 2].map((r) => [16 + g * 29, 221 + r * 13, 25, 10] as const))} fill={c.land} />
          <Idle move="beat" every={1.7 + g * 0.4} by="0.45">
            <path d={dots(...[0, 1, 2].map((r) => [21 + g * 29, 226 + r * 13, 2] as const))} fill={c.ok} />
          </Idle>
          <path d={[0, 1, 2].map((r) => `M${28 + g * 29} ${226 + r * 13}h9`).join('')} stroke={c.sky} strokeWidth={2} strokeLinecap="round" />
        </Part>
      ))}
      <Part y={210}>
        <T x={146} y={213} fontSize={10} fontWeight={600} fill={c.mute} bad="Downtime">
          Uptime
        </T>
      </Part>
      <Part y={230} at={0.8}>
        <T x={145} y={238} fontSize={23} fontWeight={900} letterSpacing={-0.5} fill={c.white} bad={nap}>
          99.98%
        </T>
      </Part>
      {[0, 1, 2].map((g) => (
        <Part key={g} y={252}>
          <path d={rects(1, ...Array.from({ length: 6 }, (_, i) => [146 + (g * 6 + i) * 4.6, 248, 3, 11] as const))} fill={g === 1 ? c.sky : c.ok} />
        </Part>
      ))}
      <Part y={210}>
        <T x={250} y={213} fontSize={10} fontWeight={600} fill={c.mute}>
          Requests
        </T>
      </Part>
      {[0, 1, 2, 3].map((g) => (
        <Part key={g} y={246}>
          <path d={rects(1.5, ...[0, 1, 2].map((i) => [250 + (g * 3 + i) * 8, 259 - REQUESTS[g * 3 + i]!, 5.5, REQUESTS[g * 3 + i]!] as const))} fill={g === 3 ? c.sun : c.sky} />
        </Part>
      ))}
      <Part at={0.96} y={22} glitch={['scramble', 'dead']}>
        <path d={rects(10.5, [246, 12, 100, 21])} fill={c.ok} />
        <circle cx={259} cy={22.5} r={3.5} fill={c.deep} />
        <T x={267} y={26.5} fontSize={11} fontWeight={800} fill={c.deep} bad={pill[1]}>
          {pill[0]}
        </T>
      </Part>
      <Part at={1} y={100} glitch={['off']}>
        {LINKS.map(([a, b], i) => {
          const [[x1, y1], [x2, y2]] = [REGIONS[a], REGIONS[b]];
          return (
            <Idle key={i} move="hop" every={3 + (i % 3) * 0.7} from={i * 0.9}>
              <Idle move="go" every={3 + (i % 3) * 0.7} from={i * 0.9} to={[x2 - x1, y2 - y1]}>
                <circle cx={x1} cy={y1} r={3.5} fill={c.sun} />
              </Idle>
            </Idle>
          );
        })}
      </Part>
    </>
  ),
  [
    {
      words: ['zero', 'shh', 'it naps', 'likes the quiet', 'null'],
      name: ['Nimbus & Daughters', 'Nimbus & Null'],
      // Two small ones, following along.
      badge: [dots([8, 16.5, 2.3], [11.5, 14.5, 3.3], [15, 16.5, 2.3], [43, 12.5, 2], [46.5, 10.5, 3], [50, 12.5, 2]), 'sky'],
      regions: ['Pine', 'Ridge', 'Fjord', 'Dune', 'Delta', 'Koi', 'Reef'],
      lost: 'zzz',
      load: 'Servers (0)',
      nap: 'it naps',
      pill: ['7 of 7 awake', 'Shh, asleep'],
    },
    {
      words: ['Ohio', 'also Ohio', 'same one', 'me too', 'deja vu'],
      colors: { night: '#10303a', deep: '#0a2129', land: '#2f6d6d', line: '#4f9f98', mute: '#9ccfca' },
      name: ['Big Weather', 'Same Weather'],
      badge: [dots([22, 37, 1.7], [31, 37, 1.7], [40, 37, 1.7]), 'sun'],
      regions: ['Drizzle', 'Gale', 'Sleet', 'Haze', 'Thunder', 'Mist', 'Breeze'],
      lost: 'Ohio',
      load: 'Servers (same one)',
      nap: 'deja vu',
      pill: ['7 different', 'all Ohio'],
    },
    {
      words: ['40,000', '39,999 idle', 'one', '$NaN', 'invoice'],
      colors: { night: '#26214a', deep: '#1a1636', land: '#584f96', line: '#8379cc', mute: '#b9b1e6' },
      name: ['Cirrus Freight', 'Cirrus Fright'],
      badge: [rects(1, [22, 34, 18, 7]), 'sun'],
      regions: ['Crane', 'Quay', 'Buoy', 'Dock', 'Barge', 'Pier', 'Hull'],
      lost: 'idle',
      load: 'Servers (40,000)',
      nap: '$9,999',
      pill: ['7 of 7 busy', '1 of 40,000'],
    },
  ] as const,
);
