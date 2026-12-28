import type { DifficultyTier, SongEntry } from '../types/rhythm';
import { assetUrl } from '../utils/assetUrl';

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

function build4kTierUrls(folder: string, prefix = folder): Partial<Record<DifficultyTier, string>> {
  return {
    GOLD: encodeURI(assetUrl(`charts/${folder}/${prefix}_4B_NM.osu`)),
    DIAMOND: encodeURI(assetUrl(`charts/${folder}/${prefix}_4B_HD.osu`)),
    MITHRIL: encodeURI(assetUrl(`charts/${folder}/${prefix}_4B_MX.osu`)),
    ETERNITY: encodeURI(assetUrl(`charts/${folder}/${prefix}_4B_SC.osu`)),
  };
}

export const DEFAULT_YT_SACHUL_OSU = buildFallback4kChart(
  '[MV] 이터널 리턴 - 사출사출 댄스 [네 기꺼이 / はいよろこんで]',
  '슝슝좍 (원곡: 콧치노 켄토)',
  146,
  76500,
);

function compareTrackTitle(a: SongEntry, b: SongEntry): number {
  const isHangul = (s: string) => /^[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(s.trim());
  const aKo = isHangul(a.title);
  const bKo = isHangul(b.title);
  if (aKo !== bKo) return aKo ? 1 : -1;
  return a.title.localeCompare(b.title, aKo ? 'ko-KR' : 'en-US', { sensitivity: 'base' });
}

// 허가 대기 중인 트랙 (트랙 리스트에서 임시 제외)
export const PENDING_PERMISSION_SONGS: SongEntry[] = [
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

export const BUILTIN_SONGS: SongEntry[] = ([
  {
    id: 'yt-red-heart',
    title: 'Red Heart (feat. NAYUBI)',
    artist: '이터널 리턴 OST · feat. NAYUBI',
    sourceLabel: '유튜브 공식 임베드 · 3:20',
    videoTitle: 'Red Heart (feat. NAYUBI)',
    channelName: 'Eternal Return',
    videoDescription: '이터널 리턴 OST — Red Heart (feat. NAYUBI)\n4K 전용 NM / HD / MX / SC 채보 수록',
    youtubeUrl: 'https://www.youtube.com/watch?v=IIGZmPxHLzs',
    youtubeId: 'IIGZmPxHLzs',
    expectedDurationSec: 200,
    difficultyLabel: '4K CHART',
    lanes: 4,
    bpm: 132,
    osuContent: buildFallback4kChart('Red Heart (feat. NAYUBI)', '이터널 리턴 OST · feat. NAYUBI', 132, 200353),
    tierOsuUrls: build4kTierUrls('Red Heart (feat. NAYUBI)'),
    accentColor: '#ff4d6d',
  },
  {
    id: 'yt-sweet-salty',
    title: 'Sweet Salty (feat. 김아름)',
    artist: '이터널 리턴 OST · feat. 김아름',
    sourceLabel: '유튜브 공식 임베드 · 2:09',
    videoTitle: 'Sweat&Salty',
    channelName: 'Eternal Return',
    videoDescription: '이터널 리턴 OST — Sweet Salty (Sweat&Salty) (feat. 김아름)\n4K 전용 NM / HD / MX / SC 채보 수록',
    youtubeUrl: 'https://www.youtube.com/watch?v=CJM4t8yY0ao',
    youtubeId: 'CJM4t8yY0ao',
    expectedDurationSec: 129,
    difficultyLabel: '4K CHART',
    lanes: 4,
    bpm: 160,
    osuContent: buildFallback4kChart('Sweet Salty (feat. 김아름)', '이터널 리턴 OST · feat. 김아름', 160, 128658),
    tierOsuUrls: build4kTierUrls('Sweet Salty (feat. 김아름)'),
    accentColor: '#3df5ff',
  },
  {
    id: 'yt-knights-of-the-dawn',
    title: 'Knights of the Dawn (feat. 최윤나)',
    artist: '이터널 리턴 OST · feat. 최윤나',
    sourceLabel: '유튜브 공식 임베드 · 4:04',
    videoTitle: 'Knights of the Dawn',
    channelName: 'Eternal Return',
    videoDescription: '이터널 리턴 OST — Knights of the Dawn (feat. 최윤나)\n4K 전용 NM / HD / MX / SC 채보 수록',
    youtubeUrl: 'https://www.youtube.com/watch?v=NIjiqjGB000',
    youtubeId: 'NIjiqjGB000',
    expectedDurationSec: 244,
    difficultyLabel: '4K CHART',
    lanes: 4,
    bpm: 204,
    osuContent: buildFallback4kChart('Knights of the Dawn (feat. 최윤나)', '이터널 리턴 OST · feat. 최윤나', 204, 243842),
    tierOsuUrls: build4kTierUrls('Knights of the Dawn (feat. 최윤나)'),
    accentColor: '#b794f4',
  },
  {
    id: 'yt-high-light',
    title: 'High Light (feat. NAYUBI)',
    artist: '이터널 리턴 OST · feat. NAYUBI',
    sourceLabel: '유튜브 공식 임베드 · 2:21',
    videoTitle: 'High Light',
    channelName: 'Eternal Return',
    videoDescription: '이터널 리턴 OST — High Light (feat. NAYUBI)\n4K 전용 NM / HD / MX / SC 채보 수록',
    youtubeUrl: 'https://www.youtube.com/watch?v=yOQGCiDOxmE',
    youtubeId: 'yOQGCiDOxmE',
    expectedDurationSec: 141,
    difficultyLabel: '4K CHART',
    lanes: 4,
    bpm: 125,
    osuContent: buildFallback4kChart('High Light (feat. NAYUBI)', '이터널 리턴 OST · feat. NAYUBI', 125, 141157),
    tierOsuUrls: build4kTierUrls('High Light (feat. NAYUBI)'),
    accentColor: '#ff70a6',
  },
  {
    id: 'yt-golden-willow-byeoleun',
    title: '골든 윌로우 (feat. 별은)',
    artist: '이터널 리턴 OST · feat. 별은',
    sourceLabel: '유튜브 공식 임베드 · 3:14',
    videoTitle: '골든 윌로우 (feat. 별은)',
    channelName: 'Eternal Return',
    videoDescription: '이터널 리턴 OST — 골든 윌로우 (feat. 별은)\n4K 전용 NM / HD / MX / SC 채보 수록',
    youtubeUrl: 'https://www.youtube.com/watch?v=VTx5HgfETwA',
    youtubeId: 'VTx5HgfETwA',
    expectedDurationSec: 194,
    difficultyLabel: '4K CHART',
    lanes: 4,
    bpm: 140,
    osuContent: buildFallback4kChart('골든 윌로우 (feat. 별은)', '이터널 리턴 OST · feat. 별은', 140, 194175),
    tierOsuUrls: build4kTierUrls('골든 윌로우 (feat. 별은)'),
    accentColor: '#ffd166',
  },
  {
    id: 'yt-golden-willow-chiaki',
    title: '골든 윌로우 (feat. 마유무라 치아키)',
    artist: '이터널 리턴 OST · feat. 마유무라 치아키',
    sourceLabel: '유튜브 공식 임베드 · 3:15',
    videoTitle: '골든 윌로우 (feat. 마유무라 치아키)',
    channelName: 'Eternal Return',
    videoDescription: '이터널 리턴 OST — 골든 윌로우 (feat. 마유무라 치아키)\n4K 전용 NM / HD / MX / SC 채보 수록',
    youtubeUrl: 'https://www.youtube.com/watch?v=loBeFcAGBA0',
    youtubeId: 'loBeFcAGBA0',
    expectedDurationSec: 195,
    difficultyLabel: '4K CHART',
    lanes: 4,
    bpm: 140,
    osuContent: buildFallback4kChart('골든 윌로우 (feat. 마유무라 치아키)', '이터널 리턴 OST · feat. 마유무라 치아키', 140, 194598),
    tierOsuUrls: build4kTierUrls('골든 윌로우 (feat. 마유무라 치아키)'),
    accentColor: '#f59e0b',
  },
] as SongEntry[]).sort(compareTrackTitle);
