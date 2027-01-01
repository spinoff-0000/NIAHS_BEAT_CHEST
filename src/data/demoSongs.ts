import type { DifficultyTier, SongEntry } from '../types/rhythm';
import { assetUrl } from '../utils/assetUrl';
import { CHART_MANIFEST } from './chartManifest';
import { YOUTUBE_TRACK_META, type RawYouTubeTrackMeta } from './youtubeTracks';

// Fallback 4K .osu chart if tier-specific .osu files are unavailable
function buildFallback4kChart(title: string, artist: string, bpm: number, durationMs = 76500): string {
  const beatLength = Math.round((60000 / bpm) * 100) / 100;
  const header = `osu file format v14

[General]
AudioFilename: audio.mp3
AudioLeadIn: 0
Mode: 3

[Metadata]
Title:${title}
TitleUnicode:${title}
Artist:${artist}
ArtistUnicode:${artist}
Creator:NiaH Project
Version:4K Standard

[Difficulty]
HPDrainRate:5
CircleSize:4
OverallDifficulty:8
ApproachRate:5

[TimingPoints]
0,${beatLength},4,2,0,100,1,0

[HitObjects]
`;
  const lanesX = [64, 192, 320, 448];
  const lines: string[] = [];
  const stepMs = Math.max(200, Math.round(beatLength));
  for (let t = 2000, idx = 0; t <= durationMs; t += stepMs, idx++) {
    const lane = idx % 4;
    if (idx % 16 === 12 && t + stepMs * 2 <= durationMs) {
      lines.push(`${lanesX[lane]},192,${t},128,0,${t + stepMs * 2}:0:0:0:`);
      t += stepMs;
    } else {
      lines.push(`${lanesX[lane]},192,${t},1,0,0:0:0:0:`);
    }
  }
  return header + lines.join('\n');
}

function manifestToTierUrls(folder: string): Partial<Record<DifficultyTier, string>> | undefined {
  const entry = CHART_MANIFEST[folder];
  if (!entry) return undefined;
  const urls: Partial<Record<DifficultyTier, string>> = {};
  for (const [tier, relPath] of Object.entries(entry.tierPaths) as [DifficultyTier, string][]) {
    urls[tier] = encodeURI(assetUrl(relPath));
  }
  return urls;
}

function cleanDisplayTitle(videoTitle: string): string {
  return videoTitle
    .replace(/^\[이터널 리턴 OST\]\s*/i, '')
    .replace(/^\[MV\]\s*이터널 리턴\s*-\s*/i, '')
    .replace(/^\[MV\]\s*/i, '')
    .replace(/^이터널 리턴\s*-\s*/i, '')
    .trim();
}

function compareTrackTitle(a: SongEntry, b: SongEntry): number {
  const isHangul = (s: string) => /^[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(s.trim());
  const aKo = isHangul(a.title);
  const bKo = isHangul(b.title);
  if (aKo !== bKo) return aKo ? 1 : -1;
  return a.title.localeCompare(b.title, aKo ? 'ko-KR' : 'en-US', { sensitivity: 'base' });
}

function normChartKey(s: string): string {
  return s
    .replace(/^\[MV\]\s*/i, '')
    .replace(/^\[이터널 리턴 OST\]\s*/i, '')
    .replace(/[?:/|.*&']/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const CHART_FOLDER_BY_NORM = new Map<string, string>(
  Object.keys(CHART_MANIFEST).map((folder) => [normChartKey(folder), folder]),
);

function resolveChartFolder(meta: RawYouTubeTrackMeta, overrideFolder?: string): string | undefined {
  if (overrideFolder && CHART_MANIFEST[overrideFolder]) return overrideFolder;
  return CHART_FOLDER_BY_NORM.get(normChartKey(meta.videoTitle));
}

interface TrackChartOverride {
  id?: string;
  folder: string;
  title?: string;
  artist?: string;
  accentColor?: string;
}

const CHART_OVERRIDES: Record<string, TrackChartOverride> = {
  IIGZmPxHLzs: {
    id: 'yt-red-heart',
    folder: 'Red Heart (feat. NAYUBI)',
    title: 'Red Heart (feat. NAYUBI)',
    artist: '이터널 리턴 OST · feat. NAYUBI',
    accentColor: '#ff4d6d',
  },
  CJM4t8yY0ao: {
    id: 'yt-sweet-salty',
    folder: 'Sweet Salty (feat. 김아름)',
    title: 'Sweet & Salty (feat. 김아름)',
    artist: '이터널 리턴 OST · feat. 김아름',
    accentColor: '#3df5ff',
  },
  NIjiqjGB000: {
    id: 'yt-knights-of-the-dawn',
    folder: 'Knights of the Dawn (feat. 최윤나)',
    title: 'Knights of the Dawn (feat. 최윤나)',
    artist: '이터널 리턴 OST · feat. 최윤나',
    accentColor: '#b794f4',
  },
  yOQGCiDOxmE: {
    id: 'yt-high-light',
    folder: 'High Light (feat NAYUBI)',
    title: 'High Light (feat. NAYUBI)',
    artist: '이터널 리턴 OST · feat. NAYUBI',
    accentColor: '#ff70a6',
  },
  VTx5HgfETwA: {
    id: 'yt-golden-willow-byeoleun',
    folder: '골든 윌로우 (feat. 별은)',
    title: '골든 윌로우 (feat. 별은)',
    artist: '이터널 리턴 OST · feat. 별은',
    accentColor: '#ffd166',
  },
  loBeFcAGBA0: {
    id: 'yt-golden-willow-chiaki',
    folder: '골든 윌로우 (feat. 마유무라 치아키)',
    title: '골든 윌로우 (feat. 마유무라 치아키)',
    artist: '이터널 리턴 OST · feat. 마유무라 치아키',
    accentColor: '#f59e0b',
  },
  XgnpZn8hXnc: {
    id: 'yt-sachul-dance',
    folder: '이터널 리턴 - 사출사출 댄스 [네 기꺼이 _ はいよろこんで]',
    title: '사출사출 댄스 [네 기꺼이 / はいよろこんで]',
    artist: '슝슝좍 · 원곡: 콧치노 켄토',
    accentColor: '#ff3b9a',
  },
  y9PiiR00ats: {
    folder: '불꽃 (feat. 아오쿠모 린 하나코 나나)',
  },
  '-laLjYaD64U': {
    folder: 'Eternal World',
  },
  mjU3km5QlPc: {
    folder: 'Summertime (feat. NC-A)',
  },
  LOpWbbfCUr4: {
    folder: '流星-Shooting-Star',
  },
  r30iFqaPJRY: {
    folder: 'The Instinct',
  },
};

function toSongEntry(meta: RawYouTubeTrackMeta): SongEntry {
  const override = CHART_OVERRIDES[meta.youtubeId];
  const title = override?.title ?? cleanDisplayTitle(meta.videoTitle);
  const artist = override?.artist ?? (meta.channelName === '이터널 리턴' ? '이터널 리턴 OST' : meta.channelName);
  const chartFolder = resolveChartFolder(meta, override?.folder);
  const manifestEntry = chartFolder ? CHART_MANIFEST[chartFolder] : undefined;
  const bpm = manifestEntry?.bpm ?? 130;
  const durationMs = Math.max(40000, (meta.expectedDurationSec || 120) * 1000 - 2000);

  return {
    id: override?.id ?? `yt-${meta.youtubeId}`,
    title,
    artist,
    sourceLabel: meta.sourceLabel,
    videoTitle: meta.videoTitle,
    channelName: meta.channelName,
    videoDescription: meta.videoDescription,
    youtubeUrl: meta.youtubeUrl,
    youtubeId: meta.youtubeId,
    expectedDurationSec: meta.expectedDurationSec,
    difficultyLabel: '4K CHART',
    lanes: 4,
    bpm,
    osuContent: buildFallback4kChart(title, artist, bpm, durationMs),
    tierOsuUrls: chartFolder ? manifestToTierUrls(chartFolder) : undefined,
    accentColor: override?.accentColor ?? (meta.channelName === '이터널 리턴' ? '#3df5ff' : '#ff3b9a'),
  };
}

function buildUniqueSongs(items: RawYouTubeTrackMeta[]): SongEntry[] {
  const seenIds = new Set<string>();
  const songs: SongEntry[] = [];
  for (const item of items) {
    if (!item.youtubeId || seenIds.has(item.youtubeId)) continue;
    seenIds.add(item.youtubeId);
    songs.push(toSongEntry(item));
  }
  return songs.sort(compareTrackTitle);
}

export const BUILTIN_SONGS: SongEntry[] = buildUniqueSongs(YOUTUBE_TRACK_META);
