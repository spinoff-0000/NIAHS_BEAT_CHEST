export type KeyMode = 4 | 5 | 6 | 8;

export type DifficultyTier = 'GOLD' | 'DIAMOND' | 'MITHRIL' | 'ETERNITY';

export type JudgmentType = 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS';

export interface TimingPoint {
  time: number; // ms
  beatLength: number; // ms per beat (when uninherited)
  bpm: number;
  meter: number;
  uninherited: boolean;
}

export interface ChartNote {
  id: number;
  lane: number; // 0-indexed
  time: number; // ms
  endTime: number | null; // ms for hold notes, null for tap notes
  isHold: boolean;
}

export interface ParsedOsuChart {
  title: string;
  titleUnicode: string;
  artist: string;
  artistUnicode: string;
  creator: string;
  version: string; // Difficulty name
  mode: number;
  lanes: KeyMode;
  audioLeadIn: number;
  bpm: number;
  durationMs: number;
  timingPoints: TimingPoint[];
  notes: ChartNote[];
  tapCount: number;
  holdCount: number;
}

export interface SongEntry {
  id: string;
  title: string;
  artist: string;
  sourceLabel: string; // e.g., "Official MV", "Built-in Synth"
  videoTitle: string;
  channelName: string;
  videoDescription: string;
  youtubeUrl: string;
  youtubeId: string;
  expectedDurationSec?: number;
  difficultyLabel: string;
  lanes: KeyMode;
  bpm: number;
  osuContent: string;
  tierOsuUrls?: Partial<Record<DifficultyTier, string>>;
  accentColor?: string;
  isCustom?: boolean;
}

export type NoteStyle = 'arrow-ring' | 'capsule';

export interface GameSettings {
  scrollSpeed: number; // 1.0 ~ 4.0 (pixels/ms multiplier)
  offsetMs: number; // -300 ~ +300
  sfxVolume: number; // 0 ~ 1
  youtubeVolume: number; // 0 ~ 100
  keyBindings: Record<KeyMode, string[]>;
  showBeatLines: boolean;
  gameWorldFx: boolean;
  noteStyle: NoteStyle;
}

export interface PlayResult {
  songTitle: string;
  artist: string;
  difficultyLabel: string;
  lanes: KeyMode;
  score: number;
  accuracy: number; // 0 ~ 100
  maxCombo: number;
  counts: Record<JudgmentType, number>;
  grade: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';
  isFullCombo: boolean;
  isAllPerfect: boolean;
}
