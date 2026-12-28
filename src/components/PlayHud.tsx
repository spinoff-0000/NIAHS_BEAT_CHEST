import { memo, useSyncExternalStore } from 'react';
import { Pause, Play } from 'lucide-react';
import type { LiveHudState } from './RhythmCanvas';
import { assetUrl } from '../utils/assetUrl';

const INITIAL_HUD: LiveHudState = {
  score: 0,
  combo: 0,
  maxCombo: 0,
  accuracy: 100,
  lastJudgment: null,
  lastDeltaMs: null,
  currentTimeMs: 0,
  progress: 0,
  counts: { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 },
  gameWorldActive: false,
};

let currentHud: LiveHudState = INITIAL_HUD;
const listeners = new Set<() => void>();

export const hudStore = {
  get: (): LiveHudState => currentHud,
  set: (next: LiveHudState) => {
    currentHud = next;
    for (const fn of listeners) fn();
  },
  reset: () => {
    currentHud = INITIAL_HUD;
    for (const fn of listeners) fn();
  },
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

function useLiveHud(): LiveHudState {
  return useSyncExternalStore(hudStore.subscribe, hudStore.get, hudStore.get);
}

function getNiahMoodText(hud: LiveHudState): string {
  if (hud.lastJudgment === 'MISS') return '아, 렉... (MISS)';
  if (hud.gameWorldActive) return 'GAME WORLD 발동!';
  if (hud.combo >= 15) return 'FULL COMBO 가자!';
  return '비트주머니 가동 중';
}

function getNiahEmoticonSrc(hud: LiveHudState): string {
  if (hud.lastJudgment === 'MISS') {
    return hud.counts.MISS >= 6 && hud.combo === 0
      ? assetUrl('images/emoticons/niah06.png')
      : assetUrl('images/emoticons/niah01.png');
  }
  if (hud.gameWorldActive) return assetUrl('images/emoticons/niah05.png');
  if (hud.combo >= 10) return assetUrl('images/emoticons/niah02.png');
  if (hud.lastJudgment === 'GOOD') return assetUrl('images/emoticons/niah03.png');
  return assetUrl('images/emoticons/niah00.png');
}

export const DesktopPlayHudCard = memo(function DesktopPlayHudCard({
  songTitle,
  songArtist,
  offsetMs,
  onTogglePause,
  onExit,
}: {
  songTitle: string;
  songArtist: string;
  offsetMs: number;
  onTogglePause: () => void;
  onExit: () => void;
}) {
  const hud = useLiveHud();
  const moodText = getNiahMoodText(hud);
  const emoticonSrc = getNiahEmoticonSrc(hud);

  return (
    <div
      className="play-side-card"
      style={{
        display: 'grid',
        gridTemplateColumns: '1.15fr 1fr',
        gap: 14,
        alignItems: 'center',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>NOW PLAYING</div>
          <div style={{ fontWeight: 700, fontSize: '0.94rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {songTitle}
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{songArtist}</div>
        </div>

        <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
          <div
            style={{
              width: `${Math.round(hud.progress * 100)}%`,
              height: '100%',
              background: 'linear-gradient(90deg, var(--neon-pink), var(--neon-cyan))',
            }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>SCORE</div>
            <div className="font-arcade" style={{ fontSize: '1.18rem', fontWeight: 700 }}>
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>ACCURACY</div>
            <div className="font-arcade" style={{ fontSize: '1.18rem', fontWeight: 700, color: 'var(--neon-cyan)' }}>
              {hud.accuracy.toFixed(2)}%
            </div>
          </div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'right' }}>
            <strong style={{ color: '#fff' }}>{offsetMs}ms</strong>
            <br />
            (`[ / ]`)
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          <span>P {hud.counts.PERFECT}</span>
          <span>GR {hud.counts.GREAT}</span>
          <span>GD {hud.counts.GOOD}</span>
          <span>M {hud.counts.MISS}</span>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-arcade" style={{ flex: 1, padding: '8px 10px', fontSize: '0.84rem' }} onClick={onTogglePause}>
            <Pause size={14} /> 일시정지
          </button>
          <button className="btn-arcade" style={{ padding: '8px 12px', fontSize: '0.84rem' }} onClick={onExit}>
            나가기
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          paddingLeft: 10,
          borderLeft: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <img
          src={emoticonSrc}
          alt={moodText}
          className="niah-chibi-img"
          style={{ width: '100%', maxWidth: 204, height: 'auto', aspectRatio: '1 / 1' }}
        />
        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--neon-pink)', marginTop: 6 }}>
          {moodText}
        </div>
      </div>
    </div>
  );
});

export const CanvasHudOverlay = memo(function CanvasHudOverlay() {
  const hud = useLiveHud();
  return (
    <div className="canvas-hud-overlay">
      {hud.combo > 0 && <div className="combo-num">{hud.combo}</div>}
      {hud.lastJudgment && (
        <div
          key={hud.counts.PERFECT + hud.counts.GREAT + hud.counts.GOOD + hud.counts.MISS}
          className={`judge-pop judge-pop-anim judge-${hud.lastJudgment}`}
        >
          {hud.lastJudgment}
          {hud.lastDeltaMs !== null && (
            <span
              style={{
                fontSize: '0.72rem',
                marginLeft: 8,
                WebkitTextFillColor: 'rgba(255,255,255,0.85)',
                fontStyle: 'normal',
              }}
            >
              {hud.lastDeltaMs > 0 ? `+${hud.lastDeltaMs}ms` : `${hud.lastDeltaMs}ms`}
            </span>
          )}
        </div>
      )}
    </div>
  );
});

export const MobilePortraitHudStrip = memo(function MobilePortraitHudStrip({
  showStartButton,
  onTogglePause,
  onManualStart,
}: {
  showStartButton: boolean;
  onTogglePause: () => void;
  onManualStart: () => void;
}) {
  const hud = useLiveHud();
  return (
    <div className="play-side-card" style={{ padding: '8px 10px', textAlign: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem' }}>
        <span className="font-arcade" style={{ fontWeight: 700 }}>{hud.score.toLocaleString()}</span>
        <span className="font-arcade" style={{ color: 'var(--neon-cyan)', fontWeight: 700 }}>
          {hud.accuracy.toFixed(1)}%
        </span>
        <button
          className="btn-arcade"
          style={{ padding: '3px 7px', fontSize: '0.7rem', borderRadius: 6 }}
          onClick={onTogglePause}
        >
          <Pause size={12} />
        </button>
      </div>
      <div style={{ marginTop: 4, minHeight: 24 }}>
        {hud.combo > 0 && (
          <span className="font-arcade" style={{ fontSize: '1rem', fontWeight: 800, marginRight: 6 }}>
            {hud.combo}C
          </span>
        )}
        {hud.lastJudgment && (
          <span className={`judge-pop judge-${hud.lastJudgment}`} style={{ fontSize: '0.92rem', marginTop: 0, padding: 0 }}>
            {hud.lastJudgment}
          </span>
        )}
      </div>
      {showStartButton && (
        <button
          className="btn-arcade btn-primary"
          style={{ padding: '5px 8px', fontSize: '0.72rem', marginTop: 4, width: '100%' }}
          onClick={onManualStart}
        >
          <Play size={12} /> 시작
        </button>
      )}
    </div>
  );
});

export const MobileLandscapeHudStrip = memo(function MobileLandscapeHudStrip({
  onTogglePause,
}: {
  onTogglePause: () => void;
}) {
  const hud = useLiveHud();
  return (
    <div className="play-side-card" style={{ padding: '8px 10px', textAlign: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
        <span className="font-arcade" style={{ fontWeight: 700 }}>{hud.score.toLocaleString()}</span>
        <span className="font-arcade" style={{ color: 'var(--neon-cyan)', fontWeight: 700 }}>
          {hud.accuracy.toFixed(1)}%
        </span>
        <button
          className="btn-arcade"
          style={{ padding: '4px 8px', fontSize: '0.72rem', borderRadius: 6 }}
          onClick={onTogglePause}
        >
          <Pause size={12} />
        </button>
      </div>
      <div style={{ marginTop: 4, minHeight: 28 }}>
        {hud.combo > 0 && (
          <span className="font-arcade" style={{ fontSize: '1.15rem', fontWeight: 800, marginRight: 8 }}>
            {hud.combo} COMBO
          </span>
        )}
        {hud.lastJudgment && (
          <span className={`judge-pop judge-${hud.lastJudgment}`} style={{ fontSize: '1rem', marginTop: 0, padding: 0 }}>
            {hud.lastJudgment}
          </span>
        )}
      </div>
    </div>
  );
});
