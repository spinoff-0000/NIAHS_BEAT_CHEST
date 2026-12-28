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
    sourceLabel: '유튜브 공식 임베드 · 3:24',
    videoTitle: '[이터널 리턴 OST] Red Heart (feat. NAYUBI)',
    channelName: '이터널 리턴',
    videoDescription:
      '안녕하세요. 루미아 섬의 생존자 여러분,\n이터널 리턴 신규 OST - Red Heart (feat. NAYUBI)를 소개합니다.\n\n1월 25일 오후 6시부터 다양한 음원 플렛폼에도 추가될 예정이오니, \n생존자 여러분의 많은 관심 부탁드립니다.\n\n▼[Credits]\nVideo by 강교생 Kangyosang\nMusic Produced by LVPS @ Artive Sound\nMusic Co-Produced by haru\nComposed by LVPS\nArranged by LVPS\nBrass Arranged by 고동현\nLyrics by 안중근, LVPS, 김정현\n\nVocal by NAYUBI\nChorus by NAYUBI\nGuitar by Roséthic\nMIDI Programming by LVPS\nBrass Mock-Up by LVPS\n\nVocal Directing by LVPS, 안중근, 김정현\nVocal Recording by 정영원 @ Puzzle Recording Studio\nDigital Editing by LVPS\nMixing & Mastering by PRIKA\n\nCreative Directed by Nimble Neuron\nExecutive Produced by Frontal Lobe Injury\n\n▼[Lyrics]\nBet on your heart\n\nKnow how we do it\n하나 뿐인 주인공의 Homeground (Homeground)\n(Not afraid, right?)\n\n잠깐 (기다려) 심호흡 크게 (Sniff it)\n화려한 꿈의 향기가 나잖아\n\n위험의 가치, 비로소 증명돼, 승리의 그 순간\n시험해 봐 너의 Fate, 기회는 너에게도 찾아오니까\n\nAttention, baby\n조금 더 Push, push, push 강렬하게\n\nAttention, baby\n오늘의 주인공은 너\n결과는 너에게 달려 있어\n\n걸어 봐 Red or black\n더 망설이면 Loss\n오늘 밤은 Betting harder\n들려 너의 맘\n\n정말 원한다면 (Jackpot, pot, pot)\n바로 여기 타오르는\nRed heart in your hand\n\n(Go for it)\n(Check your lucky clover, beating your red heart)\n붉은 심장박동 Pulsing\nPlaying day and night\n\n(What you waiting?)\n(Maybe it’s your diamond, long live your mighty spade)\nCome dance the final showdown\n\n서로를 쳐다보는 저 사람들의 눈칠 봐\n예상해 봐 누가 (Maybe it’s you)\n살아남을까 (Maybe not)\n정해졌다면 You gotta go take the crown\n\n봐, 읽을 수 없는 Face\n능숙한 듯 패를 숨겨 언제나\n(눈을 떼려) 하지 마 (마지막 잔을) 마시는 건\n꼭 너여야만 해\n\nAttention, baby\n조금 더 Push, push, push 강렬하게 (강렬하게)\n\nAttention, baby (Baby)\n오늘의 주인공은 너\n결과는 너에게 달려 있어\n\n걸어 봐 Red or black\n더 망설이면 Loss\n오늘 밤은 Betting harder\n들려 너의 맘\n\n정말 원한다면 (Jackpot, pot, pot)\n바로 여기 타오르는\nRed heart in your hand\n\n(Go for it)\n(Check your lucky clover, beating your red heart)\n붉은 심장박동 Pulsing\nPlaying day and night\n\n(What you waiting?)\n(Maybe it’s your diamond, long live your mighty spade)\nCome dance the final showdown',
    youtubeUrl: 'https://www.youtube.com/watch?v=IIGZmPxHLzs',
    youtubeId: 'IIGZmPxHLzs',
    expectedDurationSec: 204,
    difficultyLabel: '4K CHART',
    lanes: 4,
    bpm: 132,
    osuContent: buildFallback4kChart('Red Heart (feat. NAYUBI)', '이터널 리턴 OST · feat. NAYUBI', 132, 200353),
    tierOsuUrls: build4kTierUrls('Red Heart (feat. NAYUBI)'),
    accentColor: '#ff4d6d',
  },
  {
    id: 'yt-sweet-salty',
    title: 'Sweet & Salty (feat. 김아름)',
    artist: '이터널 리턴 OST · feat. 김아름',
    sourceLabel: '유튜브 공식 임베드 · 2:12',
    videoTitle: '[이터널 리턴 OST] Sweet & Salty (feat. 김아름)',
    channelName: '이터널 리턴',
    videoDescription:
      'Video by 팥쥐 POTG\n\n[Credits]\n\nMusic Produced by Artive Sound\n- Producer: LVPS, haru\n- Composer: LVPS, haru\n- Arranger: LVPS, haru\n- Lyrics: LVPS, 안중근, haru\n- MIDI Programming: LVPS\n- Vocal Directing: LVPS, 안중근\n- Digital Editing: LVPS, haru\n- Mixing & Mastering: PRIKA\n\nVocal by 김아름\nChorus by 김아름\nVocal Recording by 정영원 @ Puzzle Recording Studio\n\nCreative Directed by Nimble Neuron\nExecutive Produced by Frontal Lobe Injury',
    youtubeUrl: 'https://www.youtube.com/watch?v=CJM4t8yY0ao',
    youtubeId: 'CJM4t8yY0ao',
    expectedDurationSec: 132,
    difficultyLabel: '4K CHART',
    lanes: 4,
    bpm: 160,
    osuContent: buildFallback4kChart('Sweet & Salty (feat. 김아름)', '이터널 리턴 OST · feat. 김아름', 160, 128658),
    tierOsuUrls: build4kTierUrls('Sweet Salty (feat. 김아름)'),
    accentColor: '#3df5ff',
  },
  {
    id: 'yt-knights-of-the-dawn',
    title: 'Knights of the Dawn (feat. 최윤나)',
    artist: '이터널 리턴 OST · feat. 최윤나',
    sourceLabel: '유튜브 공식 임베드 · 4:10',
    videoTitle: '[이터널 리턴 OST] Knights of the Dawn (feat. 최윤나)',
    channelName: '이터널 리턴',
    videoDescription:
      '*자막을 설정하고 가사와 함께 감상해 보세요!\nVisualized by Aduare\n\n[Credits]\n\nMusic Produced by Artive Sound\n- Producer: haru\n- Composer: haru\n- Arranger: haru, YUMU\n- Lyrics: 김정현, haru\n- MIDI Programming: haru\n- Vocal Direction: 김정현, haru\n- Digital Editing: haru\n- Mixing & Mastering: PRIKA\n\nVocals by 최윤나\nChorus by 최윤나\nVocals Recorded by 김태일 @ D-Day Sound\n\nCreative Directed by Nimble Neuron\nExecutive Produced by Frontal Lobe Injury',
    youtubeUrl: 'https://www.youtube.com/watch?v=NIjiqjGB000',
    youtubeId: 'NIjiqjGB000',
    expectedDurationSec: 250,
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
    sourceLabel: '유튜브 공식 임베드 · 2:24',
    videoTitle: '[이터널 리턴 OST] High Light (feat. NAYUBI)',
    channelName: '이터널 리턴',
    videoDescription:
      '안녕하세요. 루미아 섬의 생존자 여러분,\n이터널 리턴 신규 OST - High Light (feat. NAYUBI)를 소개합니다.\n\nVideo Illustration by RheaMW\nVideo Editing by Mini\n\n[Credits]\n\nMusic Produced by Artive Sound\n- Producer: LVPS, haru\n- Composer: LVPS, haru\n- Arranger: LVPS\n- Lyrics: LVPS, 안중근\n- Guitar: LVPS\n- MIDI Programming: LVPS\n- Vocal Direction: LVPS, 안중근\n- Digital Editing: LVPS, PRIKA\n- Mixing & Mastering: PRIKA\n\nVocals by NAYUBI\nChorus by NAYUBI\nVocals Recorded by 이기혁, 이윤서, 신홍재 @ pondsound studios, NAYUBI\n\nCreative Directed by Nimble Neuron\nExecutive Produced by Frontal Lobe Injury\n\n[Lyrics]\n\n우리들은 High light\nYes! Dive to the sunlight\n늘 이런저런 고민들은 Throw ’em away \n\n지금 느낌 Feel nice\nWe-we having fun like\n(Never stop this tune ’cause I still want it)\n\nIt’s time to ignite\n매일 끝도 없이 반복하던 상상 \n(Don’t stop me, I’m on fire, fire, fire)\n\nWhen I’m on the green light\n막 자꾸 눈칠 보내\n눈이 마주친 순간\n\n빛을 담은 바다 \n저 물결에 닿을까 (That’s right) \n\n마주 보며 터지는 Bright smile\n(누가 뭐래도 너는) My side \n(내 말 이해했다면)\n(Come on, bae, you’re my high light)\n\n화려하게 빛나는 (우린) Hi-hi-high light (High light)\n리듬은 Excite 더 짜릿하게\n\nDaytime to midnight\n저 파도소린 Delight\n모른다면 따라해 (Just like this)\n\nMaybe you get me bright like\n(Hey, hey, here we go)\nBaby, you get me bright like\n\n치직대는 Radio\nHey, wanna get out 둘이\n가끔씩은 벗어나 볼까\n\n가득 채운 물총, Pow\n두 손에 풀 장전\n선상의 Thrill for fun\n\n함께 찍은 사진\n꼭 모두의 선물 같아\n\n어깨 위에 던지듯 High five \n(우리 호흡은 마치) High score\n저 높이 꿈꾸듯 날아가\n\n화려하게 빛나는 (우린) Hi-hi-high light (High light)\n리듬은 Excite 더 짜릿하게\n\nDaytime to midnight\n저 파도소린 Delight\n모른다면 따라해 (Just like this)\n\nMaybe you get me bright like\n(Hey, hey, here we go)\nBaby, I get you bright like',
    youtubeUrl: 'https://www.youtube.com/watch?v=yOQGCiDOxmE',
    youtubeId: 'yOQGCiDOxmE',
    expectedDurationSec: 144,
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
    sourceLabel: '유튜브 공식 임베드 · 3:17',
    videoTitle: '[이터널 리턴 OST] 골든 윌로우 (feat. 별은)',
    channelName: '이터널 리턴',
    videoDescription:
      '영상 제작: Taenyaki, Keuy \n🗺️시즌 9 : 마츠리 상세보기\nhttps://event.playeternalreturn.com/S9/MatsuriTeasing\n\n🎵OST 인게임에서 받기\nhttps://event.playeternalreturn.com/S9/GoldenWillow\n\n▼Credits\n\nMusic Produced by LVPS @ Artive Sound\nComposed by LVPS, haru\nArranged by LVPS, 3Q4L\nLyrics by LVPS, haru\nVocal by 별은\nChorus by 별은\nGuitar by Roséthic\nBass by kaon\nMIDI Programming by LVPS\n\nVocal Directing by LVPS, 안중근\nVocal Recording by 정영원 @ Puzzle Recording Studio\nDigital Editing by LVPS, haru\nMixing & Mastering by PRIKA\n\nProject Managed by Eternal Return\nExecutive Produced by Nimble Neuron\n\n▼ Lyrics\n\n노을이 막을 내린 하늘  \n초롱빛이 춤추는 거리를 걸어라  \n밤으로 물든 너의 눈에  \n꽃이 피어날 거야 \n\n아직 불타지 않은 선향 꽃에  \n잘 가란 말은 지금 필요 없잖아  \n그냥 모른 척 나와 춤추자  \n이 밤에 \n\n저 멀리 울려라  \n끝나지 않을 Festa  \n이 바램과 이 떨림이  \n저 달에 들리게  \n\n밤을 갈라라  \n더 뛰어라 날아라  \n저 하늘 끝까지  \nLat ta ta \n\n(La la la la)\n더 확 피어오르리라\n(La la la la)\n두 눈에 그려라\n(La la la la)\n가장 밝은 금빛의 꽃이\n우릴 덮기 전에\n불러라 \n\n손끝에는 별빛이  \n발끝에는 리듬이  \n닫힌 너의 마음을  \n전부 열어 줄 거야  \n\n가고 싶은 대로 걸어  \n흐름을 따라  \n가볍게  \nLalat ta ta \n\n음악에 막이 오른 거리  \n이 길을 따라서 다 함께 걸어라  \n빛으로 물든 너의 눈에  \n꽃잎이 열릴 거야 \n\n아직 전하지 못한 괴로움을  \n숨기지 말고 이제 털어놓아 봐  \n그냥 다 잊고 나와 춤추자  \n이 밤에 \n\n저 멀리 울려라\n끝나지 않을 Festa\n이 바램과 이 떨림이\n저 달에 들리게\n\n밤을 갈라라\n더 뛰어라 날아라\n저 하늘 끝까지\nLat ta ta\n\n더 확 피어오르리라\n두 눈에 그려라\n가장 밝은 금빛의 꽃이\n우릴 덮기 전에\n불러라\n\n아직 진심이 아니야\n너 안의 작은 꽃잎을 \n하늘에 펼쳐 봐\n \n망울을 펼치고\n수놓아라\n아름답게 피어나거라\n\n저 하늘에 닿아라\n더 퍼져라 Presto\n밤바람과 꽃잎들이 \n그림을 펼치게 \n\n함께 올라라\n더 뛰어라 날아라\n비단이 밤을 밝히리라',
    youtubeUrl: 'https://www.youtube.com/watch?v=VTx5HgfETwA',
    youtubeId: 'VTx5HgfETwA',
    expectedDurationSec: 197,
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
    sourceLabel: '유튜브 공식 임베드 · 3:17',
    videoTitle: '[이터널 리턴 OST] 골든 윌로우 (feat. 마유무라 치아키)',
    channelName: '이터널 리턴',
    videoDescription:
      '영상 제작: Taenyaki, Keuy \n🗺️시즌 9 : 마츠리 상세보기\nhttps://event.playeternalreturn.com/S9/MatsuriTeasing\n\n🎵OST 인게임에서 받기\nhttps://event.playeternalreturn.com/S9/GoldenWillow\n\n▼Credits\n\nMusic Produced by LVPS @ Artive Sound\nComposed by LVPS, haru\nArranged by LVPS, 3Q4L\nLyrics by LVPS, Joong Geun Ahn, haru\nVocal by 마유무라 치아키\nChorus by 마유무라 치아키\nGuitar by Roséthic\nBass by kaon\nMIDI Programming by LVPS\n\nVocal Directing by LVPS, 안중근\nVocal Recording by Yellow Studio\nDigital Editing by LVPS, haru\nMixing & Mastering by PRIKA\n\nProject Managed by Eternal Return\nExecutive Produced by Nimble Neuron\n\n▼ Lyrics\n\n幕下げた夕空\n踊る提灯　沿い行く街\n青黒満ちた目に\n花を灯すよ\n\n火をつけてない花火に\nさよならはまだ要らないじゃん\n知らないふりして踊ろう\n夜を\n\n派手に響け\n終わらないFesta\nこの歌よ、歓声よ\n月に届け\n\n夜を切れ\n駆け出せ、飛ばせ\n雲の向こうに\nLat ta ta\n\n(La la la la)\nいざ待望の開花\n(La la la la)\n両目に描け\n(La la la la)\n錦色の花びら\n散る前に\n叫べ\n\n手元に星が\n足にはリズム\n閉じてるハートを\n叩いてあげる\n\n我がままに歩く\n爽快なStep\n軽く\nLalat ta ta\n\n騒ぎ始める町\n小道に沿ってみんなで歩こう\n光が籠った目に\n花が見えるよ\n\nまだ見せてない悩みに\n自分騙さず吐き出して\n全部忘れて踊ろう\n夜を\n\n派手に響け\n終わらないFesta\nこの歌よ、歓声よ\n月に届け\n\n夜を切れ\n駆け出せ、飛ばせ\n雲の向こうに\nLat ta ta\n\n(La la la la)\nいざ待望の開花\n(La la la la)\n両目に描け\n(La la la la)\n錦色の花びら\n散る前に\n叫べ\n\nまだ本気じゃないわ\n君に眠ってた\n花を咲かせ\n\n指を伸ばし\n彩れ\n刹那の輝きよ\n\n夜空を照らせ\n広がれPresto\n夜風が僕らを\n祝えるように\n\n舞い上がれ\n声上げ　放て\n僕ら　揚花火さ',
    youtubeUrl: 'https://www.youtube.com/watch?v=loBeFcAGBA0',
    youtubeId: 'loBeFcAGBA0',
    expectedDurationSec: 197,
    difficultyLabel: '4K CHART',
    lanes: 4,
    bpm: 140,
    osuContent: buildFallback4kChart('골든 윌로우 (feat. 마유무라 치아키)', '이터널 리턴 OST · feat. 마유무라 치아키', 140, 194598),
    tierOsuUrls: build4kTierUrls('골든 윌로우 (feat. 마유무라 치아키)'),
    accentColor: '#f59e0b',
  },
] as SongEntry[]).sort(compareTrackTitle);
