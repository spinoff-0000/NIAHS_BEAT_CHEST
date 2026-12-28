import type { SongEntry } from '../types/rhythm';
import { assetUrl } from '../utils/assetUrl';

// Fallback 4K .osu chart (146 BPM) if tier-specific .osu files are unavailable
function buildFallbackSachulChart(): string {
  const header = `osu file format v14

[General]
AudioFilename: audio.mp3
AudioLeadIn: 0
Mode: 3

[Metadata]
Title:[MV] 이터널 리턴 - 사출사출 댄스 [네 기꺼이 / はいよろこんで]
TitleUnicode:[MV] 이터널 리턴 - 사출사출 댄스 [네 기꺼이 / はいよろこんで]
Artist:슝슝좍 (원곡: 콧치노 켄토)
Creator:NiaH Project
Version:4K Standard

[Difficulty]
HPDrainRate:5
CircleSize:4
OverallDifficulty:8
ApproachRate:5

[TimingPoints]
0,410.96,4,2,0,100,1,0

[HitObjects]
`;
  const lanesX = [64, 192, 320, 448];
  const lines: string[] = [];
  const stepMs = 411;
  for (let t = 2000, idx = 0; t <= 76500; t += stepMs, idx++) {
    const lane = idx % 4;
    if (idx % 16 === 12 && t + stepMs * 2 <= 76500) {
      lines.push(`${lanesX[lane]},192,${t},128,0,${t + stepMs * 2}:0:0:0:`);
      t += stepMs;
    } else {
      lines.push(`${lanesX[lane]},192,${t},1,0,0:0:0:0:`);
    }
  }
  return header + lines.join('\n');
}

export const DEFAULT_YT_SACHUL_OSU = buildFallbackSachulChart();

export const BUILTIN_SONGS: SongEntry[] = [
  {
    id: 'yt-sachul-dance',
    title: '[MV] 이터널 리턴 - 사출사출 댄스 [네 기꺼이 / はいよろこんで]',
    artist: '슝슝좍 · 원곡: 콧치노 켄토',
    sourceLabel: '유튜브 공식 임베드 · 1:20',
    videoTitle: '[MV] 이터널 리턴 - 사출사출 댄스 [네 기꺼이 / はいよろこんで]',
    channelName: '슝슝좍',
    videoDescription:
      '절대 강등당해서 만든거 아님\n\n원곡 : 콧치노 켄토 - 네 기꺼이 (はいよろこんで)\n\n日本語字幕を動画に追加しました。\n翻訳はSia様がしてくださいました。\nありがとうございました ! 👍\n\n일본어 자막을 동영상에 추가했습니다!\n번역은 천시아님께서 도와주셨습니다!\n감사합니다! 👍\n\n#이터널리턴 #이리 #eternalreturn #エターナルリターン #네기꺼이 #はいよろこんで #리오 #현우 #suno',
    youtubeUrl: 'https://www.youtube.com/watch?v=XgnpZn8hXnc',
    youtubeId: 'XgnpZn8hXnc',
    expectedDurationSec: 80,
    difficultyLabel: '4K CHART',
    lanes: 4,
    bpm: 146,
    osuContent: DEFAULT_YT_SACHUL_OSU,
    tierOsuUrls: {
      GOLD: assetUrl('charts/sachul/Easy/beatmap4711a3da4c58402ab54f12885a512df0.osu'),
      DIAMOND: assetUrl('charts/sachul/Medium/beatmapf819a74fddc64e1dafcdd51631d0e236.osu'),
      MITHRIL: assetUrl('charts/sachul/Hard/beatmap5e7141c86e6e4f6fa533de4504d87515.osu'),
      ETERNITY: assetUrl('charts/sachul/VeryHard/beatmapd91b18145bef4875b01aa809be82fc1c.osu'),
    },
    accentColor: '#ff3b9a',
  },
];
