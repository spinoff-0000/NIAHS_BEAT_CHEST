import type { SongEntry } from '../types/rhythm';

// Built-in 4K .osu format demo chart (played with Web Audio synth pulse if no YouTube ID is attached, or with any YouTube ID)
export const DEMO_4K_OSU = `osu file format v14

[General]
AudioFilename: audio.mp3
AudioLeadIn: 0
Mode: 3

[Metadata]
Title:NIAH'S ARCADE POUCH (SYNTH DEMO)
TitleUnicode:니아의 아케이드 주머니 (내장 신스 데모)
Artist:Built-in WebAudio Synth
Creator:NiaH Project
Version:4K Arcade Normal

[Difficulty]
HPDrainRate:5
CircleSize:4
OverallDifficulty:8
ApproachRate:5

[TimingPoints]
0,468.75,4,2,0,100,1,0

[HitObjects]
64,192,1500,1,0,0:0:0:0:
192,192,1968,1,0,0:0:0:0:
320,192,2437,1,0,0:0:0:0:
448,192,2906,1,0,0:0:0:0:
64,192,3375,1,0,0:0:0:0:
320,192,3609,1,0,0:0:0:0:
192,192,3843,1,0,0:0:0:0:
448,192,4078,1,0,0:0:0:0:
64,192,4312,128,0,5015:0:0:0:
448,192,4312,128,0,5015:0:0:0:
192,192,5250,1,0,0:0:0:0:
320,192,5484,1,0,0:0:0:0:
192,192,5718,1,0,0:0:0:0:
320,192,5953,1,0,0:0:0:0:
64,192,6187,1,0,0:0:0:0:
192,192,6421,1,0,0:0:0:0:
320,192,6656,1,0,0:0:0:0:
448,192,6890,1,0,0:0:0:0:
64,192,7125,1,0,0:0:0:0:
448,192,7125,1,0,0:0:0:0:
192,192,7593,128,0,8531:0:0:0:
320,192,7593,128,0,8531:0:0:0:
64,192,9000,1,0,0:0:0:0:
192,192,9234,1,0,0:0:0:0:
320,192,9468,1,0,0:0:0:0:
448,192,9703,1,0,0:0:0:0:
320,192,9937,1,0,0:0:0:0:
192,192,10171,1,0,0:0:0:0:
64,192,10406,1,0,0:0:0:0:
448,192,10640,1,0,0:0:0:0:
64,192,10875,1,0,0:0:0:0:
320,192,10875,1,0,0:0:0:0:
192,192,11343,1,0,0:0:0:0:
448,192,11343,1,0,0:0:0:0:
64,192,11812,128,0,12750:0:0:0:
192,192,11812,128,0,12750:0:0:0:
320,192,12984,1,0,0:0:0:0:
448,192,13218,1,0,0:0:0:0:
192,192,13453,1,0,0:0:0:0:
320,192,13687,1,0,0:0:0:0:
64,192,13921,1,0,0:0:0:0:
448,192,14156,1,0,0:0:0:0:
192,192,14390,1,0,0:0:0:0:
320,192,14625,1,0,0:0:0:0:
64,192,14859,128,0,15796:0:0:0:
448,192,14859,128,0,15796:0:0:0:
`;

export const DEMO_6K_OSU = `osu file format v14

[General]
AudioFilename: audio.mp3
AudioLeadIn: 0
Mode: 3

[Metadata]
Title:GAME WORLD OVERDRIVE (6K TEST)
TitleUnicode:니아의 게임 월드 6K 테스트
Artist:Built-in WebAudio Synth
Creator:NiaH Project
Version:6K Game World

[Difficulty]
HPDrainRate:5
CircleSize:6
OverallDifficulty:8
ApproachRate:5

[TimingPoints]
0,428.57,4,2,0,100,1,0

[HitObjects]
42,192,1500,1,0,0:0:0:0:
128,192,1714,1,0,0:0:0:0:
213,192,1928,1,0,0:0:0:0:
298,192,2142,1,0,0:0:0:0:
384,192,2357,1,0,0:0:0:0:
469,192,2571,1,0,0:0:0:0:
42,192,2785,1,0,0:0:0:0:
469,192,2785,1,0,0:0:0:0:
128,192,3214,128,0,4071:0:0:0:
384,192,3214,128,0,4071:0:0:0:
213,192,4285,1,0,0:0:0:0:
298,192,4500,1,0,0:0:0:0:
42,192,4714,1,0,0:0:0:0:
469,192,4928,1,0,0:0:0:0:
128,192,5142,1,0,0:0:0:0:
384,192,5357,1,0,0:0:0:0:
213,192,5571,128,0,6428:0:0:0:
298,192,5571,128,0,6428:0:0:0:
42,192,6857,1,0,0:0:0:0:
213,192,7071,1,0,0:0:0:0:
384,192,7285,1,0,0:0:0:0:
128,192,7500,1,0,0:0:0:0:
298,192,7714,1,0,0:0:0:0:
469,192,7928,1,0,0:0:0:0:
42,192,8357,128,0,9214:0:0:0:
469,192,8357,128,0,9214:0:0:0:
`;

// 80s test .osu chart (146 BPM) for YouTube embed sync testing
function buildTestChart80s(): string {
  const header = `osu file format v14

[General]
AudioFilename: audio.mp3
AudioLeadIn: 0
Mode: 3

[Metadata]
Title:[MV] 이터널 리턴 - 사출사출 댄스 [네 기꺼이 / はいよろこんで]
TitleUnicode:[MV] 이터널 리턴 - 사출사출 댄스 [네 기꺼이 / はいよろこんで]
Artist:슝슝좍 (원곡: 콧치노 켄토)
Creator:NiaH Project (Test Chart)
Version:4K YouTube Sync Test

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
  const stepMs = 411; // ~146 BPM quarter notes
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

export const DEMO_YT_SACHUL_OSU = buildTestChart80s();

export const BUILTIN_SONGS: SongEntry[] = [
  {
    id: 'yt-sachul-dance',
    title: '[MV] 이터널 리턴 - 사출사출 댄스 [네 기꺼이 / はいよろこんで]',
    artist: '슝슝좍 · 원곡: 콧치노 켄토',
    sourceLabel: '유튜브 공식 임베드 테스트 · 1:20',
    videoTitle: '[MV] 이터널 리턴 - 사출사출 댄스 [네 기꺼이 / はいよろこんで]',
    channelName: '슝슝좍',
    videoDescription:
      '절대 강등당해서 만든거 아님\n\n원곡 : 콧치노 켄토 - 네 기꺼이 (はいよろこんで)\n\n日本語字幕を動画に追加しました。\n翻訳はSia様がしてくださいました。\nありがとうございました ! 👍\n\n일본어 자막을 동영상에 추가했습니다!\n번역은 천시아님께서 도와주셨습니다!\n감사합니다! 👍\n\n#이터널리턴 #이리 #eternalreturn #エターナルリターン #네기꺼이 #はいよろこんで #리오 #현우 #suno',
    youtubeUrl: 'https://www.youtube.com/watch?v=XgnpZn8hXnc',
    youtubeId: 'XgnpZn8hXnc',
    expectedDurationSec: 80,
    difficultyLabel: 'YT TEST 4K',
    lanes: 4,
    bpm: 146,
    osuContent: DEMO_YT_SACHUL_OSU,
    tierOsuUrls: {
      GOLD: '/charts/sachul/Easy/beatmap4711a3da4c58402ab54f12885a512df0.osu',
      DIAMOND: '/charts/sachul/Medium/beatmapf819a74fddc64e1dafcdd51631d0e236.osu',
      MITHRIL: '/charts/sachul/Hard/beatmap5e7141c86e6e4f6fa533de4504d87515.osu',
      ETERNITY: '/charts/sachul/VeryHard/beatmapd91b18145bef4875b01aa809be82fc1c.osu',
    },
    accentColor: '#ff3b9a',
  },
  {
    id: 'demo-synth-4k',
    title: '니아의 아케이드 주머니 (내장 신스 데모)',
    artist: 'Built-in WebAudio Synth (128 BPM)',
    sourceLabel: '내장 오프라인 신스 · 저작권 프리 테스트',
    videoTitle: "NiaH's Arcade Pouch — 4K Synth Demo Track",
    channelName: 'NiaH Beat Chest Built-in Audio',
    videoDescription:
      '별도의 외부 음원 파일 없이 Web Audio API로 실시간 합성되는 128 BPM 4키 연습용 데모 트랙입니다.\n\n기본 키 배치(D / F / J / K)와 판정 타이밍, 배속, 싱크 오프셋을 오프라인 환경에서도 바로 테스트할 수 있습니다.',
    youtubeUrl: '',
    youtubeId: '',
    difficultyLabel: '4K ARCADE',
    lanes: 4,
    bpm: 128,
    osuContent: DEMO_4K_OSU,
    accentColor: '#ff3b9a',
  },
  {
    id: 'demo-synth-6k',
    title: '니아의 게임 월드 6K 테스트',
    artist: 'Built-in WebAudio Synth (140 BPM)',
    sourceLabel: '내장 오프라인 신스 · 6키 확장 테스트',
    videoTitle: 'GAME WORLD OVERDRIVE — 6K Synth Demo Track',
    channelName: 'NiaH Beat Chest Built-in Audio',
    videoDescription:
      '니아의 궁극기 "니아의 게임 월드"를 모티브로 한 140 BPM 6키 확장 데모 트랙입니다.\n\n기본 키 배치(S / D / F / J / K / L)로 단노트와 동시 롱노트 패턴을 테스트할 수 있습니다.',
    youtubeUrl: '',
    youtubeId: '',
    difficultyLabel: '6K GAME WORLD',
    lanes: 6,
    bpm: 140,
    osuContent: DEMO_6K_OSU,
    accentColor: '#3df5ff',
  },
];
