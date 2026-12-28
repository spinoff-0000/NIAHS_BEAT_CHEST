import type { ChartNote, DifficultyTier, KeyMode, ParsedOsuChart, TimingPoint } from '../types/rhythm';

function normalizeKeyMode(circleSize: number): KeyMode {
  const rounded = Math.round(circleSize);
  if (rounded <= 4) return 4;
  if (rounded === 5) return 5;
  if (rounded <= 6) return 6;
  return 8;
}

export function parseOsuChart(rawText: string): ParsedOsuChart {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  let section = '';

  let mode = 3;
  let audioLeadIn = 0;
  let title = 'Untitled Track';
  let titleUnicode = '';
  let artist = 'Unknown Artist';
  let artistUnicode = '';
  let creator = 'Unknown';
  let version = 'Normal';
  let circleSize = 4;

  const timingPoints: TimingPoint[] = [];
  const notes: ChartNote[] = [];
  let noteId = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//')) continue;

    if (line.startsWith('[') && line.endsWith(']')) {
      section = line.slice(1, -1);
      continue;
    }

    if (section === 'General' || section === 'Metadata' || section === 'Difficulty') {
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const key = line.slice(0, colonIdx).trim();
      const val = line.slice(colonIdx + 1).trim();

      if (section === 'General') {
        if (key === 'Mode') mode = Number(val) || 0;
        if (key === 'AudioLeadIn') audioLeadIn = Number(val) || 0;
      } else if (section === 'Metadata') {
        if (key === 'Title') title = val || title;
        if (key === 'TitleUnicode') titleUnicode = val;
        if (key === 'Artist') artist = val || artist;
        if (key === 'ArtistUnicode') artistUnicode = val;
        if (key === 'Creator') creator = val || creator;
        if (key === 'Version') version = val || version;
      } else if (section === 'Difficulty') {
        if (key === 'CircleSize') circleSize = Number(val) || 4;
      }
      continue;
    }

    if (section === 'TimingPoints') {
      const parts = line.split(',');
      if (parts.length < 2) continue;
      const time = Number(parts[0]);
      const beatLength = Number(parts[1]);
      const meter = parts[2] ? Number(parts[2]) : 4;
      const uninherited = parts[6] !== undefined ? Number(parts[6]) === 1 : beatLength > 0;
      if (Number.isFinite(time) && Number.isFinite(beatLength)) {
        const bpm = uninherited && beatLength > 0 ? Math.round((60000 / beatLength) * 100) / 100 : 120;
        timingPoints.push({ time, beatLength, bpm, meter: meter || 4, uninherited });
      }
      continue;
    }

    if (section === 'HitObjects') {
      const parts = line.split(',');
      if (parts.length < 5) continue;
      const x = Number(parts[0]);
      const time = Number(parts[2]);
      const type = Number(parts[3]);
      if (!Number.isFinite(x) || !Number.isFinite(time) || !Number.isFinite(type)) continue;

      const lanes = normalizeKeyMode(circleSize);
      const lane = Math.min(lanes - 1, Math.max(0, Math.floor((x * lanes) / 512)));
      const isHold = (type & 128) !== 0;

      let endTime: number | null = null;
      if (isHold && parts[5]) {
        const endPart = parts[5].split(':')[0];
        const parsedEnd = Number(endPart);
        if (Number.isFinite(parsedEnd) && parsedEnd > time) {
          endTime = parsedEnd;
        }
      }

      notes.push({
        id: noteId++,
        lane,
        time,
        endTime,
        isHold: isHold && endTime !== null,
      });
    }
  }

  notes.sort((a, b) => a.time - b.time || a.lane - b.lane);
  timingPoints.sort((a, b) => a.time - b.time);

  const primaryTiming = timingPoints.find((tp) => tp.uninherited && tp.beatLength > 0);
  const bpm = primaryTiming ? primaryTiming.bpm : 120;

  let lastMs = 0;
  let holdCount = 0;
  for (const n of notes) {
    if (n.isHold) holdCount++;
    const end = n.endTime ?? n.time;
    if (end > lastMs) lastMs = end;
  }

  return {
    title,
    titleUnicode: titleUnicode || title,
    artist,
    artistUnicode: artistUnicode || artist,
    creator,
    version,
    mode,
    lanes: normalizeKeyMode(circleSize),
    audioLeadIn,
    bpm,
    durationMs: lastMs + 2500,
    timingPoints,
    notes,
    tapCount: notes.length - holdCount,
    holdCount,
  };
}

export function adaptChartForModeAndTier(
  chart: ParsedOsuChart,
  targetLanes: KeyMode,
  tier: DifficultyTier,
): ParsedOsuChart {
  const baseNotes = chart.notes;
  const remapped: ChartNote[] = [];
  let nextId = 0;

  for (let i = 0; i < baseNotes.length; i++) {
    const n = baseNotes[i];
    // Gold: keep ~65% of notes for an accessible chart
    if (tier === 'GOLD' && i % 3 === 2 && !n.isHold) continue;

    const mappedLane =
      chart.lanes === targetLanes
        ? n.lane
        : Math.min(targetLanes - 1, Math.floor((n.lane / chart.lanes) * targetLanes));

    remapped.push({
      ...n,
      id: nextId++,
      lane: mappedLane,
    });

    // Mithril / Eternity: add extra accent notes for higher challenge
    if ((tier === 'MITHRIL' && i % 4 === 1 && !n.isHold) || (tier === 'ETERNITY' && i % 2 === 0 && !n.isHold)) {
      const mirrorLane = (targetLanes - 1 - mappedLane + (tier === 'ETERNITY' ? 1 : 0)) % targetLanes;
      if (mirrorLane !== mappedLane) {
        remapped.push({
          id: nextId++,
          lane: mirrorLane,
          time: n.time,
          endTime: null,
          isHold: false,
        });
      }
    }
  }

  remapped.sort((a, b) => a.time - b.time || a.lane - b.lane);
  const holdCount = remapped.filter((n) => n.isHold).length;

  return {
    ...chart,
    lanes: targetLanes,
    version: tier,
    notes: remapped,
    tapCount: remapped.length - holdCount,
    holdCount,
  };
}
