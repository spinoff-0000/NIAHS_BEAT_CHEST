import { memo, useEffect, useRef, type ReactNode } from 'react';
import type {
  ChartNote,
  GameSettings,
  JudgmentType,
  KeyMode,
  ParsedOsuChart,
  PlayResult,
} from '../types/rhythm';
import type { YouTubePlayerController, YouTubePlayStatus } from './YouTubeStage';
import { synthSfx } from '../utils/synthSfx';
import { synthMusic } from '../utils/synthMusic';

export interface LiveHudState {
  score: number;
  combo: number;
  maxCombo: number;
  accuracy: number;
  lastJudgment: JudgmentType | null;
  lastDeltaMs: number | null;
  currentTimeMs: number;
  progress: number;
  counts: Record<JudgmentType, number>;
  gameWorldActive: boolean;
}

interface RhythmCanvasProps {
  chart: ParsedOsuChart;
  settings: GameSettings;
  isYoutubeMode: boolean;
  ytController: YouTubePlayerController | null;
  ytStatus: YouTubePlayStatus;
  isPaused: boolean;
  isStarted: boolean;
  splitMode?: boolean;
  centerSlot?: ReactNode;
  canvasClassName?: string;
  onHudUpdate: (hud: LiveHudState) => void;
  onFinish: (result: PlayResult) => void;
  onTogglePause: () => void;
  onAdjustOffset: (deltaMs: number) => void;
}

interface RuntimeNote extends ChartNote {
  hit: boolean;
  missed: boolean;
  holding: boolean;
  holdCompleted: boolean;
  lastHoldTickMs: number;
}

interface HitEffect {
  lane: number;
  color: string;
  createdAt: number;
}

const JUDGMENT_WINDOWS = {
  PERFECT: 45,
  GREAT: 90,
  GOOD: 135,
  MISS: 155,
};

const JUDGMENT_WEIGHT: Record<JudgmentType, number> = {
  PERFECT: 1,
  GREAT: 0.7,
  GOOD: 0.35,
  MISS: 0,
};

function getLaneColors(lanes: KeyMode): string[] {
  if (lanes === 4) {
    return ['#ff3b9a', '#3df5ff', '#3df5ff', '#ff3b9a'];
  }
  if (lanes === 5) {
    return ['#ff3b9a', '#3df5ff', '#f7b731', '#3df5ff', '#ff3b9a'];
  }
  if (lanes === 6) {
    return ['#ff3b9a', '#b794f4', '#3df5ff', '#3df5ff', '#b794f4', '#ff3b9a'];
  }
  return ['#ff3b9a', '#b794f4', '#3df5ff', '#ffd166', '#ffd166', '#3df5ff', '#b794f4', '#ff3b9a'];
}

function getLaneArrowAngle(lane: number, lanes: KeyMode): number | null {
  // Angles in radians: 0 = right, PI/2 = down, PI = left, -PI/2 = up
  if (lanes === 4) {
    return [Math.PI, Math.PI / 2, -Math.PI / 2, 0][lane] ?? 0;
  }
  if (lanes === 5) {
    if (lane === 2) return null; // Center pad note (circle)
    return [Math.PI, Math.PI / 2, 0, -Math.PI / 2, 0][lane] ?? 0;
  }
  if (lanes === 6) {
    return [Math.PI, (Math.PI * 3) / 4, Math.PI / 2, -Math.PI / 2, Math.PI / 4, 0][lane] ?? 0;
  }
  return [
    Math.PI,
    (Math.PI * 3) / 4,
    Math.PI / 2,
    -Math.PI / 4,
    (-Math.PI * 3) / 4,
    -Math.PI / 2,
    Math.PI / 4,
    0,
  ][lane] ?? 0;
}

function drawArrowRingNote(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  angle: number | null,
  isMissed: boolean,
) {
  const stroke = isMissed ? '#66627a' : color;
  ctx.fillStyle = isMissed ? 'rgba(40, 36, 56, 0.7)' : 'rgba(20, 10, 34, 0.88)';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner bright ring
  ctx.strokeStyle = isMissed ? 'rgba(255,255,255,0.15)' : 'rgba(255, 225, 245, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
  ctx.stroke();

  if (angle === null) {
    ctx.fillStyle = stroke;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.36, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Crisp directional arrow inside the ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = isMissed ? '#8d86a8' : '#ffe6f4';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = radius * 0.48;
  ctx.beginPath();
  ctx.moveTo(-s, 0);
  ctx.lineTo(s * 0.85, 0);
  ctx.moveTo(s * 0.15, -s * 0.65);
  ctx.lineTo(s * 0.85, 0);
  ctx.lineTo(s * 0.15, s * 0.65);
  ctx.stroke();
  ctx.restore();
}

function computeGrade(acc: number): PlayResult['grade'] {
  if (acc >= 98) return 'S+';
  if (acc >= 93) return 'S';
  if (acc >= 85) return 'A';
  if (acc >= 75) return 'B';
  if (acc >= 60) return 'C';
  return 'D';
}

export const RhythmCanvas = memo(function RhythmCanvas({
  chart,
  settings,
  isYoutubeMode,
  ytController,
  ytStatus,
  isPaused,
  isStarted,
  splitMode = false,
  centerSlot,
  canvasClassName = '',
  onHudUpdate,
  onFinish,
  onTogglePause,
  onAdjustOffset,
}: RhythmCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const leftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const settingsRef = useRef(settings);
  const isPausedRef = useRef(isPaused);
  const isStartedRef = useRef(isStarted);
  const ytStatusRef = useRef(ytStatus);
  const ytCtrlRef = useRef(ytController);

  settingsRef.current = settings;
  isPausedRef.current = isPaused;
  isStartedRef.current = isStarted;
  ytStatusRef.current = ytStatus;
  ytCtrlRef.current = ytController;

  const hudCbRef = useRef(onHudUpdate);
  const finishCbRef = useRef(onFinish);
  const pauseCbRef = useRef(onTogglePause);
  const offsetCbRef = useRef(onAdjustOffset);

  hudCbRef.current = onHudUpdate;
  finishCbRef.current = onFinish;
  pauseCbRef.current = onTogglePause;
  offsetCbRef.current = onAdjustOffset;

  useEffect(() => {
    synthSfx.setVolume(settings.sfxVolume);
    synthMusic.setVolume(settings.sfxVolume);
  }, [settings.sfxVolume]);

  useEffect(() => {
    const lanes = chart.lanes;
    const half = Math.ceil(lanes / 2);

    const ctxOpts: CanvasRenderingContext2DSettings = { alpha: false };
    const targets: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; laneStart: number; laneEnd: number }[] = [];
    if (splitMode) {
      const lc = leftCanvasRef.current;
      const rc = rightCanvasRef.current;
      if (!lc || !rc) return;
      const lctx = lc.getContext('2d', ctxOpts);
      const rctx = rc.getContext('2d', ctxOpts);
      if (!lctx || !rctx) return;
      targets.push({ canvas: lc, ctx: lctx, laneStart: 0, laneEnd: half });
      targets.push({ canvas: rc, ctx: rctx, laneStart: half, laneEnd: lanes });
    } else {
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d', ctxOpts);
      if (!ctx) return;
      targets.push({ canvas: c, ctx, laneStart: 0, laneEnd: lanes });
    }
    const laneColors = getLaneColors(lanes);
    const runtimeNotes: RuntimeNote[] = chart.notes
      .map((n) => ({
        ...n,
        hit: false,
        missed: false,
        holding: false,
        holdCompleted: false,
        lastHoldTickMs: n.time,
      }))
      .sort((a, b) => a.time - b.time);

    // Pre-cache pressed lane gradients per target
    const laneGradients = targets.map((t) => {
      const judgeY = t.canvas.height - 88;
      const subCount = t.laneEnd - t.laneStart;
      const arr: CanvasGradient[] = [];
      for (let i = 0; i < subCount; i++) {
        const grad = t.ctx.createLinearGradient(0, judgeY - 220, 0, judgeY);
        grad.addColorStop(0, 'rgba(255, 59, 154, 0)');
        grad.addColorStop(1, `${laneColors[t.laneStart + i]}44`);
        arr.push(grad);
      }
      return arr;
    });

    let firstActiveIdx = 0;

    const pressedLanes = new Array<boolean>(lanes).fill(false);
    const activePointerLanes = new Map<number, number>();
    const hitEffects: HitEffect[] = [];

    const counts: Record<JudgmentType, number> = {
      PERFECT: 0,
      GREAT: 0,
      GOOD: 0,
      MISS: 0,
    };

    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let lastJudgment: JudgmentType | null = null;
    let lastDeltaMs: number | null = null;
    let finished = false;

    // Clock state
    let songClockMs = -1200; // 1.2s lead-in for offline synth
    let lastFrameTs = performance.now();
    let lastYtSyncCheckTs = 0;
    let smoothedDriftMs = 0;
    let lastHudEmitTs = 0;
    let ytStartedPlayback = false;
    let finishTriggeredAtMs: number | null = null;

    synthMusic.reset();
    synthMusic.setVolume(settingsRef.current.sfxVolume);
    synthSfx.setVolume(settingsRef.current.sfxVolume);

    const calcAccuracy = () => {
      const total = counts.PERFECT + counts.GREAT + counts.GOOD + counts.MISS;
      if (total === 0) return 100;
      const weighted =
        counts.PERFECT * JUDGMENT_WEIGHT.PERFECT +
        counts.GREAT * JUDGMENT_WEIGHT.GREAT +
        counts.GOOD * JUDGMENT_WEIGHT.GOOD;
      return Math.round((weighted / total) * 10000) / 100;
    };

    const emitHud = (nowMs: number, force = false) => {
      if (!force && nowMs - lastHudEmitTs < 80) return;
      lastHudEmitTs = nowMs;
      hudCbRef.current({
        score: Math.round(score),
        combo,
        maxCombo,
        accuracy: calcAccuracy(),
        lastJudgment,
        lastDeltaMs,
        currentTimeMs: Math.max(0, songClockMs),
        progress: Math.min(1, Math.max(0, songClockMs / Math.max(1, chart.durationMs))),
        counts: { ...counts },
        gameWorldActive: settingsRef.current.gameWorldFx && combo >= 20,
      });
    };

    const registerJudgment = (tier: JudgmentType, deltaMs: number | null, lane: number, nowPerf: number) => {
      counts[tier] += 1;
      lastJudgment = tier;
      lastDeltaMs = deltaMs;

      if (tier === 'MISS') {
        combo = 0;
        synthSfx.playMiss();
      } else {
        combo += 1;
        if (combo > maxCombo) maxCombo = combo;
        const comboBonus = 1 + Math.min(combo, 100) * 0.002;
        const basePoints = tier === 'PERFECT' ? 300 : tier === 'GREAT' ? 200 : 100;
        score += basePoints * comboBonus;
        synthSfx.playHit(tier);
        hitEffects.push({ lane, color: laneColors[lane], createdAt: nowPerf });
      }
      emitHud(nowPerf, true);
    };

    const triggerLaneDown = (laneIdx: number) => {
      if (!isStartedRef.current || isPausedRef.current) return;
      if (laneIdx < 0 || laneIdx >= lanes) return;

      pressedLanes[laneIdx] = true;
      const effectiveTime = songClockMs - settingsRef.current.offsetMs;
      const nowPerf = performance.now();

      const candidate = runtimeNotes.find(
        (n) =>
          !n.hit &&
          !n.missed &&
          n.lane === laneIdx &&
          Math.abs(n.time - effectiveTime) <= JUDGMENT_WINDOWS.MISS,
      );

      if (!candidate) return;

      const delta = effectiveTime - candidate.time;
      const absDelta = Math.abs(delta);

      let tier: JudgmentType = 'MISS';
      if (absDelta <= JUDGMENT_WINDOWS.PERFECT) tier = 'PERFECT';
      else if (absDelta <= JUDGMENT_WINDOWS.GREAT) tier = 'GREAT';
      else if (absDelta <= JUDGMENT_WINDOWS.GOOD) tier = 'GOOD';
      else tier = 'MISS';

      candidate.hit = true;
      if (tier === 'MISS') {
        candidate.missed = true;
        registerJudgment('MISS', Math.round(delta), laneIdx, nowPerf);
      } else {
        if (candidate.isHold && candidate.endTime !== null) {
          candidate.holding = true;
          candidate.lastHoldTickMs = effectiveTime;
        }
        registerJudgment(tier, Math.round(delta), laneIdx, nowPerf);
      }
    };

    const triggerLaneUp = (laneIdx: number) => {
      if (laneIdx < 0 || laneIdx >= lanes) return;
      pressedLanes[laneIdx] = false;
      const effectiveTime = songClockMs - settingsRef.current.offsetMs;
      const nowPerf = performance.now();

      for (const n of runtimeNotes) {
        if (n.lane === laneIdx && n.holding && n.endTime !== null) {
          n.holding = false;
          if (effectiveTime >= n.endTime - JUDGMENT_WINDOWS.GOOD) {
            n.holdCompleted = true;
            registerJudgment('PERFECT', 0, laneIdx, nowPerf);
          } else {
            n.missed = true;
            registerJudgment('MISS', null, laneIdx, nowPerf);
          }
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        pauseCbRef.current();
        return;
      }
      if (e.key === '[') {
        offsetCbRef.current(-5);
        return;
      }
      if (e.key === ']') {
        offsetCbRef.current(5);
        return;
      }

      const keyLower = e.key.toLowerCase();
      const bindings = settingsRef.current.keyBindings[lanes];
      const laneIdx = bindings.findIndex((k) => k.toLowerCase() === keyLower);
      if (laneIdx === -1) return;

      e.preventDefault();
      triggerLaneDown(laneIdx);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const keyLower = e.key.toLowerCase();
      const bindings = settingsRef.current.keyBindings[lanes];
      const laneIdx = bindings.findIndex((k) => k.toLowerCase() === keyLower);
      if (laneIdx === -1) return;
      triggerLaneUp(laneIdx);
    };

    const pointerCleanups: (() => void)[] = [];
    const handlePointerUpOrCancel = (e: PointerEvent) => {
      const laneIdx = activePointerLanes.get(e.pointerId);
      if (laneIdx !== undefined) {
        activePointerLanes.delete(e.pointerId);
        triggerLaneUp(laneIdx);
      }
    };

    for (const t of targets) {
      const count = t.laneEnd - t.laneStart;
      const onDown = (e: PointerEvent) => {
        const rect = t.canvas.getBoundingClientRect();
        if (rect.width <= 0) return;
        const ratioX = (e.clientX - rect.left) / rect.width;
        const localIdx = Math.min(count - 1, Math.max(0, Math.floor(ratioX * count)));
        const laneIdx = t.laneStart + localIdx;
        activePointerLanes.set(e.pointerId, laneIdx);
        t.canvas.setPointerCapture?.(e.pointerId);
        triggerLaneDown(laneIdx);
      };
      t.canvas.addEventListener('pointerdown', onDown);
      t.canvas.addEventListener('pointerup', handlePointerUpOrCancel);
      t.canvas.addEventListener('pointercancel', handlePointerUpOrCancel);
      pointerCleanups.push(() => {
        t.canvas.removeEventListener('pointerdown', onDown);
        t.canvas.removeEventListener('pointerup', handlePointerUpOrCancel);
        t.canvas.removeEventListener('pointercancel', handlePointerUpOrCancel);
      });
    }

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let rafId = 0;

    const renderFrame = (nowPerf: number) => {
      const rawDt = Math.max(0, nowPerf - lastFrameTs);
      lastFrameTs = nowPerf;
      const dt = isYoutubeMode ? rawDt : Math.min(80, rawDt);

      const ytEndedAfterStart = isYoutubeMode && ytStartedPlayback && ytStatusRef.current === 'ended';
      const ytReadyToAdvance =
        !isYoutubeMode ||
        ytEndedAfterStart ||
        (ytStatusRef.current === 'playing' &&
          (ytStartedPlayback || (ytCtrlRef.current !== null && ytCtrlRef.current.getCurrentTime() > 0.04)));

      const running = isStartedRef.current && !isPausedRef.current && ytReadyToAdvance;

      if (running) {
        if (isYoutubeMode && ytCtrlRef.current) {
          if (!ytStartedPlayback) {
            songClockMs = ytCtrlRef.current.getCurrentTime() * 1000;
            ytStartedPlayback = true;
          } else {
            songClockMs += dt;
          }
          // Smoothed drift correction every 180ms to stay locked with YouTube even after lag spikes
          if (!ytEndedAfterStart && nowPerf - lastYtSyncCheckTs > 180) {
            lastYtSyncCheckTs = nowPerf;
            const ytMs = ytCtrlRef.current.getCurrentTime() * 1000;
            const drift = ytMs - songClockMs;
            smoothedDriftMs = smoothedDriftMs * 0.55 + drift * 0.45;
            if (Math.abs(drift) >= 180) {
              songClockMs = ytMs;
              smoothedDriftMs = 0;
            } else if (Math.abs(smoothedDriftMs) >= 28) {
              songClockMs += smoothedDriftMs * 0.28;
            }
          }
        } else {
          songClockMs += dt;
          synthMusic.tick(songClockMs, chart.bpm);
        }

        const effectiveTime = songClockMs - settingsRef.current.offsetMs;

        // Advance firstActiveIdx only after tap notes are hit OR notes have scrolled well past the bottom
        while (firstActiveIdx < runtimeNotes.length) {
          const head = runtimeNotes[firstActiveIdx];
          const tailTime = head.endTime ?? head.time;
          const offScreenPastBottom = tailTime < effectiveTime - 1500;
          const done = (head.hit && !head.isHold) || head.holdCompleted || offScreenPastBottom;
          if (!done) break;
          firstActiveIdx++;
        }

        // Check missed notes & active hold ticks (only over active window)
        for (let idx = firstActiveIdx; idx < runtimeNotes.length; idx++) {
          const n = runtimeNotes[idx];
          if (n.time - effectiveTime > JUDGMENT_WINDOWS.MISS) break;

          if (!n.hit && !n.missed && effectiveTime - n.time > JUDGMENT_WINDOWS.MISS) {
            n.missed = true;
            registerJudgment('MISS', null, n.lane, nowPerf);
          }

          if (n.holding && n.endTime !== null) {
            if (effectiveTime >= n.endTime) {
              n.holding = false;
              n.holdCompleted = true;
              registerJudgment('PERFECT', 0, n.lane, nowPerf);
            } else if (effectiveTime - n.lastHoldTickMs >= 140) {
              n.lastHoldTickMs = effectiveTime;
              score += 35;
            }
          }
        }

        emitHud(nowPerf);

        // Trigger finish with a 1.5s afterglow delay so the transition to Result feels natural
        const allNotesResolved = firstActiveIdx >= runtimeNotes.length || runtimeNotes.every((n) => n.hit || n.missed || n.holdCompleted);
        if (!finished && (songClockMs >= chart.durationMs || (ytEndedAfterStart && allNotesResolved))) {
          if (finishTriggeredAtMs === null) {
            finishTriggeredAtMs = nowPerf;
          } else if (nowPerf - finishTriggeredAtMs >= 1500) {
            finished = true;
            const acc = calcAccuracy();
            finishCbRef.current({
              songTitle: chart.titleUnicode || chart.title,
              artist: chart.artistUnicode || chart.artist,
              difficultyLabel: chart.version,
              lanes,
              score: Math.round(score),
              accuracy: acc,
              maxCombo,
              counts: { ...counts },
              grade: computeGrade(acc),
              isFullCombo: counts.MISS === 0,
              isAllPerfect: counts.MISS === 0 && counts.GOOD === 0 && counts.GREAT === 0,
            });
          }
        }
      }

      const effectiveTime = songClockMs - settingsRef.current.offsetMs;
      const pxPerMs = 0.24 * settingsRef.current.scrollSpeed;
      const gameWorldActive = settingsRef.current.gameWorldFx && combo >= 20;
      const isArrowMode = settingsRef.current.noteStyle === 'arrow-ring';
      const bindings = settingsRef.current.keyBindings[lanes];

      for (let tIdx = 0; tIdx < targets.length; tIdx++) {
        const t = targets[tIdx];
        const cachedGrads = laneGradients[tIdx];
        const ctx = t.ctx;
        const width = t.canvas.width;
        const height = t.canvas.height;
        const laneStart = t.laneStart;
        const laneEnd = t.laneEnd;
        const subCount = laneEnd - laneStart;
        const judgeY = height - 88;
        const laneWidth = Math.floor(width / subCount);
        const padX = 6;
        const noteHeight = 20;

        // Background
        ctx.fillStyle = gameWorldActive ? '#180c29' : '#0f0a1b';
        ctx.fillRect(0, 0, width, height);

        // Subtle bottom pixel blocks
        const blockCount = subCount * 2;
        const blockW = Math.floor(width / blockCount);
        for (let b = 0; b < blockCount; b++) {
          const beatPhase = Math.abs(Math.sin(nowPerf * 0.004 + (b + laneStart) * 0.9));
          const barH = 26 + Math.round(beatPhase * (gameWorldActive ? 42 : 20));
          ctx.fillStyle = b % 2 === 0 ? 'rgba(255, 59, 154, 0.14)' : 'rgba(181, 45, 255, 0.12)';
          ctx.fillRect(b * blockW + 3, height - barH, blockW - 6, barH);
        }

        if (gameWorldActive) {
          const pulse = 0.14 + Math.sin(nowPerf * 0.008) * 0.06;
          ctx.fillStyle = `rgba(255, 59, 154, ${pulse})`;
          ctx.fillRect(0, judgeY - 12, width, 24);
        }

        // Lane backgrounds & pressed key beams
        for (let i = 0; i < subCount; i++) {
          const globalLane = laneStart + i;
          const x = i * laneWidth;
          ctx.fillStyle = globalLane % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.16)';
          ctx.fillRect(x, 0, laneWidth, height);

          if (pressedLanes[globalLane]) {
            ctx.fillStyle = cachedGrads[i];
            ctx.fillRect(x, judgeY - 220, laneWidth, 220);
          }

          if (i > 0) {
            ctx.fillStyle = gameWorldActive ? 'rgba(255, 59, 154, 0.36)' : 'rgba(255, 59, 154, 0.16)';
            ctx.fillRect(x, 0, 1.5, height);
          }
        }

        // Beat lines
        if (settingsRef.current.showBeatLines && chart.bpm > 0) {
          const beatMs = 60000 / chart.bpm;
          const firstBeatIdx = Math.max(0, Math.floor((effectiveTime - 200) / beatMs));
          const maxVisibleMs = effectiveTime + judgeY / pxPerMs + 100;
          ctx.fillStyle = 'rgba(179, 157, 219, 0.12)';
          for (let b = firstBeatIdx; b * beatMs <= maxVisibleMs; b++) {
            const y = judgeY - (b * beatMs - effectiveTime) * pxPerMs;
            if (y >= 0 && y <= judgeY) {
              ctx.fillRect(0, y, width, b % 4 === 0 ? 2 : 1);
            }
          }
        }

        // Perfect Judgment Guide Line & Lane Receptors
        ctx.fillStyle = gameWorldActive ? 'rgba(255, 59, 154, 0.14)' : 'rgba(61, 245, 255, 0.08)';
        ctx.fillRect(0, judgeY - 12, width, 24);

        ctx.fillStyle = gameWorldActive ? '#ff3b9a' : '#e2d4ff';
        ctx.fillRect(0, judgeY - 1.5, width, 3);

        ctx.fillStyle = '#3df5ff';
        ctx.beginPath();
        ctx.moveTo(0, judgeY - 6);
        ctx.lineTo(9, judgeY);
        ctx.lineTo(0, judgeY + 6);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(width, judgeY - 6);
        ctx.lineTo(width - 9, judgeY);
        ctx.lineTo(width, judgeY + 6);
        ctx.closePath();
        ctx.fill();

        for (let i = 0; i < subCount; i++) {
          const globalLane = laneStart + i;
          const x = i * laneWidth + padX;
          const w = laneWidth - padX * 2;
          const cx = i * laneWidth + laneWidth / 2;
          const pressed = pressedLanes[globalLane];
          const color = laneColors[globalLane];

          if (isArrowMode) {
            const radius = Math.min(22, Math.floor(w * 0.28));
            ctx.strokeStyle = pressed ? '#ffffff' : `${color}88`;
            ctx.lineWidth = pressed ? 3 : 2;
            ctx.beginPath();
            ctx.arc(cx, judgeY, radius, 0, Math.PI * 2);
            ctx.stroke();
            if (pressed) {
              ctx.fillStyle = `${color}44`;
              ctx.fill();
            }
          } else {
            ctx.strokeStyle = pressed ? '#ffffff' : `${color}77`;
            ctx.lineWidth = pressed ? 2.5 : 1.5;
            ctx.beginPath();
            ctx.roundRect(x, judgeY - noteHeight / 2, w, noteHeight, 6);
            ctx.stroke();
            if (pressed) {
              ctx.fillStyle = `${color}44`;
              ctx.fill();
            }
          }
        }

        // Notes (iterate only from firstActiveIdx and break past visible horizon; missed notes keep scrolling off-screen)
        if (!isYoutubeMode || ytStartedPlayback) {
          const maxFutureTime = effectiveTime + (judgeY + 60) / pxPerMs;
          for (let idx = firstActiveIdx; idx < runtimeNotes.length; idx++) {
            const n = runtimeNotes[idx];
            if (n.time > maxFutureTime) break;
            if (n.lane < laneStart || n.lane >= laneEnd) continue;
            if (n.hit && !n.isHold) continue;
            if (n.holdCompleted) continue;

            const headY = judgeY - (n.time - effectiveTime) * pxPerMs;
            const tailY = n.isHold && n.endTime !== null ? judgeY - (n.endTime - effectiveTime) * pxPerMs : headY;
            if (tailY > height + 40 || headY < -40) continue;

            const localIdx = n.lane - laneStart;
            const x = localIdx * laneWidth + padX;
            const w = laneWidth - padX * 2;
            const color = laneColors[n.lane];

            if (n.isHold && n.endTime !== null) {
              const clampedHeadY = n.holding ? Math.min(judgeY, headY) : headY;
              const bodyTop = Math.max(-20, tailY);
              const bodyBottom = Math.min(height, clampedHeadY);
              if (bodyBottom > bodyTop) {
                ctx.fillStyle = n.missed ? 'rgba(140,140,160,0.28)' : `${color}66`;
                ctx.fillRect(x + 4, bodyTop, w - 8, bodyBottom - bodyTop);
                ctx.fillStyle = n.missed ? 'rgba(180,180,200,0.4)' : color;
                ctx.fillRect(x + 4, bodyTop, 2, bodyBottom - bodyTop);
                ctx.fillRect(x + w - 6, bodyTop, 2, bodyBottom - bodyTop);
              }
            }

            const drawHeadY = n.holding ? judgeY : headY;
            if (drawHeadY >= -noteHeight - 10 && drawHeadY <= height + noteHeight + 10) {
              if (isArrowMode) {
                const radius = Math.min(22, Math.floor(w * 0.28));
                const cx = localIdx * laneWidth + laneWidth / 2;
                const angle = getLaneArrowAngle(n.lane, lanes);
                drawArrowRingNote(ctx, cx, drawHeadY, radius, color, angle, n.missed);
              } else {
                ctx.fillStyle = n.missed ? '#66627a' : color;
                ctx.beginPath();
                ctx.roundRect(x, drawHeadY - noteHeight / 2, w, noteHeight, 6);
                ctx.fill();
                ctx.fillStyle = 'rgba(255,255,255,0.45)';
                ctx.fillRect(x + 4, drawHeadY - noteHeight / 2 + 3, w - 8, 4);
              }
            }
          }
        } else if (laneStart === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.font = '700 14px "Chakra Petch", "Noto Sans KR", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('유튜브 동기화 대기...', width / 2, judgeY * 0.45);
        }

        // Hit receptor buttons & key labels (hide key labels 3s after song start)
        const keyLabelAlpha =
          songClockMs < 3000 ? 1 : songClockMs < 3500 ? 1 - (songClockMs - 3000) / 500 : 0;

        for (let i = 0; i < subCount; i++) {
          const globalLane = laneStart + i;
          const x = i * laneWidth + padX;
          const w = laneWidth - padX * 2;
          const pressed = pressedLanes[globalLane];

          ctx.fillStyle = pressed ? `${laneColors[globalLane]}cc` : 'rgba(26, 20, 42, 0.9)';
          ctx.strokeStyle = laneColors[globalLane];
          ctx.lineWidth = pressed ? 3 : 1.5;
          ctx.beginPath();
          ctx.roundRect(x, judgeY + 14, w, 54, 10);
          ctx.fill();
          ctx.stroke();

          if (keyLabelAlpha > 0.02) {
            ctx.save();
            ctx.globalAlpha = keyLabelAlpha;
            ctx.fillStyle = pressed ? '#110d1b' : '#f3ebff';
            ctx.font = '700 15px "Chakra Petch", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(bindings[globalLane]?.toUpperCase() || '', x + w / 2, judgeY + 41);
            ctx.restore();
          }
        }

        // Hit flash effects
        for (const fx of hitEffects) {
          if (fx.lane < laneStart || fx.lane >= laneEnd) continue;
          const age = nowPerf - fx.createdAt;
          if (age > 220) continue;
          const alpha = 1 - age / 220;
          const radius = 14 + (age / 220) * 24;
          const cx = (fx.lane - laneStart) * laneWidth + laneWidth / 2;
          ctx.strokeStyle = fx.color;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, judgeY, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }

      // Prune expired hit effects
      for (let i = hitEffects.length - 1; i >= 0; i--) {
        if (nowPerf - hitEffects[i].createdAt > 220) {
          hitEffects.splice(i, 1);
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      for (const cleanup of pointerCleanups) cleanup();
    };
  }, [chart, isYoutubeMode, splitMode]);

  if (splitMode) {
    const half = Math.ceil(chart.lanes / 2);
    const rightCount = chart.lanes - half;
    return (
      <div className="split-play-grid">
        <div className="split-lane-wrap">
          <canvas ref={leftCanvasRef} width={half * 96} height={540} className="rhythm-canvas split-canvas" />
        </div>
        <div className="split-center-stage">{centerSlot}</div>
        <div className="split-lane-wrap">
          <canvas ref={rightCanvasRef} width={rightCount * 96} height={540} className="rhythm-canvas split-canvas" />
        </div>
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={chart.lanes === 4 ? 400 : chart.lanes === 5 ? 460 : chart.lanes === 6 ? 520 : 600}
      height={640}
      className={`rhythm-canvas ${canvasClassName}`.trim()}
    />
  );
});
