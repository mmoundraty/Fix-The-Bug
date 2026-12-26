// The full vocabulary of sounds. Components only ever use these names.
export type UiSfx =
  | 'hover' // pointer enters a keycap; barely audible
  | 'press' // any keycap goes down
  | 'panel_open'
  | 'panel_close'
  | 'select_tool' // switching scrubber head
  | 'purchase' // money leaves, something heavy lands on the desk
  | 'error' // action refused
  | 'toast'; // small notice

export type GameSfx =
  | 'type' // one keystroke; `variant` 0-3 = keyboard tier (membrane, mechanical, backlit, macro)
  | 'grab' // pick a piece up
  | 'drop' // let go of a piece somewhere neutral
  | 'snap' // THE sound: a piece locks into its place
  | 'reject' // wrong place; springs back. Soft, never a buzzer
  | 'scrub_pop' // a few corrupted pixels pop off; fired many times a second, must never get tiring
  | 'part_clean' // a block of code is completely clean; the PowerWash "ding"
  | 'file_clean' // a whole file is clean; bigger, wider ding
  | 'connect' // two ends join and current starts to flow
  | 'weld_seal' // a leaking joint seals shut
  | 'rotate_tick' // a ring moves one notch
  | 'swap' // a component is pulled out and another slotted in
  | 'fling' // a block is thrown off screen
  | 'sort' // a record lands in the right column
  | 'lock' // a padlock clicks shut
  | 'slide' // a piece slides along a rail
  | 'compile' // short machine whirr when tests start
  | 'test_pass' // one test light turns green; `pitch` rises with every pass
  | 'test_fail' // one test light turns red; low and dull, not punishing
  | 'all_green' // every test passed
  | 'squash' // a literal insect is squashed; funny, not gross
  | 'sonar' // the scanner sweeps the file
  | 'combo' // combo goes up; `pitch` rises
  | 'combo_lost'
  | 'coin' // money arrives at the counter; `pitch` may rise
  | 'stamp' // a rubber stamp hits paper (accepting contracts, approving patches)
  | 'contract_done' // the big one: project delivered and paid
  | 'level_up'
  | 'achievement'
  | 'agent_start' // an agent picks up a bug
  | 'agent_done' // an agent finishes one
  | 'agent_fail'
  | 'agent_review' // an agent wants a second pair of eyes
  | 'hotfix'; // an urgent, well-paid request comes in

export type SfxName = UiSfx | GameSfx;

/** Continuous sounds whose loudness and colour follow the player's hand. */
export type LoopName =
  | 'scrub' // intensity = how fast the scrubber is moving over dirt
  | 'beam' // the purge beam is on
  | 'weld' // welding torch on a joint
  | 'leak' // hiss of escaping memory; intensity = how much is still leaking
  | 'run'; // a program is executing

export interface SfxOptions {
  /** Semitones above the sound's own pitch. Combos and test lights climb a pentatonic scale. */
  pitch?: number;
  /** 0..1, multiplied with the sound's own level. */
  gain?: number;
  /** -1 left to 1 right. */
  pan?: number;
  variant?: number;
}
export interface LoopHandle {
  /** 0..1. Safe to call on every pointer move. */
  set(intensity: number): void;
  /** Fades out quickly and releases everything. */
  stop(): void;
}

export interface Volumes {
  music: number;
  sfx: number;
  ui: number;
}

export type MusicScene = 'office' | 'workspace' | 'off';
