import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  AlertTriangle,
  Award,
  BatteryCharging,
  Gamepad2,
  Heart,
  Info,
  MessageSquare,
  Music,
  Pause,
  Play,
  RotateCcw,
  Send,
  Settings as SettingsIcon,
  Star,
  Tv,
  User,
} from 'lucide-react';
import { WEB3FORMS_ACCESS_KEY } from './config/contact';
import { BUILTIN_SONGS } from './data/demoSongs';
import { CHANNEL_AVATARS } from './data/youtubeTracks';
import { adaptChartForModeAndTier, parseOsuChart } from './utils/osuParser';
import { synthSfx } from './utils/synthSfx';
import { titleBgm } from './utils/titleBgm';
import { assetUrl } from './utils/assetUrl';
import { RhythmCanvas } from './components/RhythmCanvas';
import {
  CanvasHudOverlay,
  DesktopPlayHudCard,
  hudStore,
  MobileLandscapeHudStrip,
  MobilePortraitHudStrip,
} from './components/PlayHud';
import {
  YouTubeStage,
  type YouTubePlayerController,
  type YouTubePlayStatus,
} from './components/YouTubeStage';
import type { DifficultyTier, GameSettings, KeyMode, PlayResult } from './types/rhythm';

type Screen = 'title' | 'select' | 'play' | 'result';

const DIFFICULTY_TIERS: { id: DifficultyTier; label: string }[] = [
  { id: 'GOLD', label: '골드' },
  { id: 'DIAMOND', label: '다이아' },
  { id: 'MITHRIL', label: '미스릴' },
  { id: 'ETERNITY', label: '이터니티' },
];

const KEY_MODES: KeyMode[] = [4, 5, 6, 8];

function sliderPctStyle(val: number, min: number, max: number): CSSProperties {
  const pct = Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
  return { '--slider-pct': `${pct}%` } as CSSProperties;
}

const DEFAULT_SETTINGS: GameSettings = {
  scrollSpeed: 3.0,
  offsetMs: 0,
  sfxVolume: 0.28,
  youtubeVolume: 75,
  keyBindings: {
    4: ['d', 'f', 'j', 'k'],
    5: ['d', 'f', ' ', 'j', 'k'],
    6: ['s', 'd', 'f', 'j', 'k', 'l'],
    8: ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'],
  },
  showBeatLines: true,
  gameWorldFx: true,
};

const STORAGE_SETTINGS_KEY = 'niah_rhythm_settings_v1';
const STORAGE_NOTICE_DISMISSED_KEY = 'niah_notice_dismissed_v1';
const STORAGE_FAVORITES_KEY = 'niah_favorite_songs_v1';

const MOSAIC_COLORS = [
  'rgba(255, 59, 154, 0.36)',
  'rgba(181, 45, 255, 0.30)',
  'rgba(139, 92, 246, 0.24)',
  'rgba(217, 70, 239, 0.32)',
  'rgba(61, 245, 255, 0.14)',
  'rgba(255, 92, 168, 0.28)',
  'transparent',
  'rgba(168, 85, 247, 0.26)',
];

const NEON_WIRES = [
  { cyan: false, duration: '4.6s', delay: '-1.2s' },
  { cyan: true, duration: '5.8s', delay: '-3.4s' },
  { cyan: false, duration: '3.9s', delay: '-0.5s' },
  { cyan: false, duration: '6.2s', delay: '-4.1s' },
  { cyan: true, duration: '4.3s', delay: '-2.0s' },
  { cyan: false, duration: '5.1s', delay: '-0.8s' },
  { cyan: false, duration: '3.7s', delay: '-2.7s' },
  { cyan: true, duration: '5.5s', delay: '-1.6s' },
  { cyan: false, duration: '4.8s', delay: '-3.9s' },
  { cyan: false, duration: '6.0s', delay: '-2.3s' },
  { cyan: true, duration: '4.1s', delay: '-0.9s' },
  { cyan: false, duration: '5.3s', delay: '-3.1s' },
];

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      keyBindings: {
        ...DEFAULT_SETTINGS.keyBindings,
        ...(parsed.keyBindings ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [settings, setSettings] = useState<GameSettings>(loadSettings);
  const [selectedSongId, setSelectedSongId] = useState<string>(BUILTIN_SONGS[0].id);
  const [selectedChannel, setSelectedChannel] = useState<string>('ALL');
  const [sortMode, setSortMode] = useState<'title' | 'bpm' | 'duration'>('title');
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FAVORITES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const [selectedKeyMode, setSelectedKeyMode] = useState<KeyMode>(4);
  const [selectedTier, setSelectedTier] = useState<DifficultyTier>('DIAMOND');
  const [fetchedOsuMap, setFetchedOsuMap] = useState<Record<string, string>>({});

  // Sliding selection frame & momentum scroll refs for Track List
  const trackListRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [selectionRect, setSelectionRect] = useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 0,
    visible: false,
  });
  const wheelVelRef = useRef(0);
  const wheelRafRef = useRef<number | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [showCreditsModal, setShowCreditsModal] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactType, setContactType] = useState<'comment' | 'inquiry'>('comment');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const noticeProceedAfterCloseRef = useRef(false);
  const [dontShowNoticeAgain, setDontShowNoticeAgain] = useState(false);
  const [pauseMenuIdx, setPauseMenuIdx] = useState(0);
  const [resultMenuIdx, setResultMenuIdx] = useState(0);
  const [editingKeyMode, setEditingKeyMode] = useState<KeyMode>(4);
  const [listeningLane, setListeningLane] = useState<number | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 1080 : false,
  );
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false,
  );
  const isTouchMobile = useMemo(
    () =>
      typeof navigator !== 'undefined' &&
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent),
    [],
  );
  const shouldAutoplayYoutube = !isMobileViewport && !isTouchMobile;
  const [bootIntro, setBootIntro] = useState<'loading' | 'ready' | 'done'>('loading');
  const [loadingCushion, setLoadingCushion] = useState<{
    active: boolean;
    phase: 'enter' | 'exit';
    label: string;
  }>({
    active: false,
    phase: 'enter',
    label: '',
  });

  // Preview debounce & controller state (prevents lag on rapid track switching)
  const [previewVideoId, setPreviewVideoId] = useState<string>('');
  const [previewController, setPreviewController] = useState<YouTubePlayerController | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  // Gameplay state
  const [ytController, setYtController] = useState<YouTubePlayerController | null>(null);
  const [ytStatus, setYtStatus] = useState<YouTubePlayStatus>('idle');
  const [ytStatusDetail, setYtStatusDetail] = useState('');
  const [ytReloadKey, setYtReloadKey] = useState(0);
  const [isStarted, setIsStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [playSessionKey, setPlaySessionKey] = useState(0);
  const [lastResult, setLastResult] = useState<PlayResult | null>(null);

  // Boot Intro Landing Screen: wait for BOTH min gauge time (1200ms) AND title BGM audio readiness
  useEffect(() => {
    if (bootIntro !== 'loading') return;
    let cancelled = false;
    const minDelay = new Promise<void>((resolve) => {
      window.setTimeout(resolve, 1200);
    });
    void Promise.all([minDelay, titleBgm.preloadAndWaitReady(4500)]).then(() => {
      if (!cancelled) {
        setBootIntro('ready');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [bootIntro]);

  // Start Title BGM as soon as Intro loading finishes (full volume on Intro/Title/Result, ducked in Select, paused in Play)
  useEffect(() => {
    if (bootIntro === 'loading') return;
    if (screen === 'title' || screen === 'result') {
      const normalVol = Math.min(1, settings.sfxVolume * 0.85);
      titleBgm.playWithVolume(normalVol);
    } else if (screen === 'select') {
      // Drop to 0 only when YouTube preview is actively playing; otherwise keep soft background volume
      const selectVol = previewPlaying ? 0 : Math.min(1, settings.sfxVolume * 0.32);
      titleBgm.playWithVolume(selectVol);
    } else {
      titleBgm.pause();
    }
  }, [bootIntro, screen, previewPlaying, settings.sfxVolume]);

  useEffect(() => {
    return () => {
      titleBgm.dispose();
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      setIsMobileViewport(window.innerWidth <= 1080);
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    synthSfx.setVolume(settings.sfxVolume);
  }, [settings]);

  // Listen for key press when rebinding a lane in Settings Modal
  useEffect(() => {
    if (!showSettingsModal || listeningLane === null) return;
    const handleRebind = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setListeningLane(null);
        return;
      }
      const keyVal = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      setSettings((prev) => {
        const nextLaneKeys = [...prev.keyBindings[editingKeyMode]];
        nextLaneKeys[listeningLane] = keyVal;
        return {
          ...prev,
          keyBindings: {
            ...prev.keyBindings,
            [editingKeyMode]: nextLaneKeys,
          },
        };
      });
      setListeningLane(null);
      synthSfx.playUiClick();
    };
    window.addEventListener('keydown', handleRebind, true);
    return () => window.removeEventListener('keydown', handleRebind, true);
  }, [showSettingsModal, listeningLane, editingKeyMode]);

  const availableChannels = useMemo(() => {
    const set = new Set<string>();
    for (const song of BUILTIN_SONGS) {
      if (song.channelName) set.add(song.channelName);
    }
    return Array.from(set);
  }, []);

  const toggleFavorite = useCallback((songId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(songId) ? prev.filter((id) => id !== songId) : [...prev, songId];
      try {
        localStorage.setItem(STORAGE_FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const allSongs = useMemo(() => {
    const filtered =
      selectedChannel === 'ALL'
        ? BUILTIN_SONGS
        : selectedChannel === 'FAV'
          ? BUILTIN_SONGS.filter((s) => favoriteIds.includes(s.id))
          : BUILTIN_SONGS.filter((s) => s.channelName === selectedChannel);

    if (sortMode === 'bpm') {
      return [...filtered].sort((a, b) => {
        const aHas = a.tierOsuUrls ? 1 : 0;
        const bHas = b.tierOsuUrls ? 1 : 0;
        if (aHas !== bHas) return bHas - aHas;
        return b.bpm - a.bpm || a.title.localeCompare(b.title, 'ko-KR');
      });
    }
    if (sortMode === 'duration') {
      return [...filtered].sort(
        (a, b) => (a.expectedDurationSec ?? 0) - (b.expectedDurationSec ?? 0) || a.title.localeCompare(b.title, 'ko-KR'),
      );
    }
    return filtered;
  }, [selectedChannel, sortMode, favoriteIds]);

  const selectedSong = useMemo(
    () => allSongs.find((s) => s.id === selectedSongId) ?? allSongs[0] ?? BUILTIN_SONGS[0],
    [allSongs, selectedSongId],
  );

  // Keep YouTube preview videoId synced immediately on select screen without destroying iframe
  useEffect(() => {
    if (screen !== 'select' || !selectedSong.youtubeId) {
      setPreviewVideoId('');
      setPreviewPlaying(false);
      return;
    }
    setPreviewVideoId(selectedSong.youtubeId);
  }, [screen, selectedSong.youtubeId]);
  // Fetch tier-specific .osu chart from public/ if configured
  const tierOsuUrl = selectedSong.tierOsuUrls?.[selectedTier];
  useEffect(() => {
    if (!tierOsuUrl || fetchedOsuMap[tierOsuUrl]) return;
    let cancelled = false;
    void fetch(tierOsuUrl)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error('Failed to load .osu'))))
      .then((text) => {
        if (cancelled) return;
        setFetchedOsuMap((prev) => ({ ...prev, [tierOsuUrl]: text }));
      })
      .catch(() => {
        // Fallback to inline osuContent if fetch fails
      });
    return () => {
      cancelled = true;
    };
  }, [tierOsuUrl, fetchedOsuMap]);

  const activeOsuContent = (tierOsuUrl && fetchedOsuMap[tierOsuUrl]) || selectedSong.osuContent;
  const rawParsedChart = useMemo(() => parseOsuChart(activeOsuContent), [activeOsuContent]);
  const parsedChart = useMemo(
    () => adaptChartForModeAndTier(rawParsedChart, selectedKeyMode, selectedTier),
    [rawParsedChart, selectedKeyMode, selectedTier],
  );

  // Update sliding selection frame position whenever selectedSongId, screen, or list order changes
  useEffect(() => {
    if (screen !== 'select' || isMobileViewport) return;
    const card = cardRefs.current[selectedSong.id];
    if (!card) {
      setSelectionRect((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setSelectionRect({
      top: card.offsetTop,
      height: card.offsetHeight,
      visible: true,
    });
    card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [screen, isMobileViewport, selectedSong.id, allSongs]);

  // Momentum wheel scroll for Track List
  const handleTrackListWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    const el = trackListRef.current;
    if (!el || el.scrollHeight <= el.clientHeight) return;
    e.preventDefault();
    wheelVelRef.current = Math.max(-48, Math.min(48, wheelVelRef.current + e.deltaY * 0.26));

    if (wheelRafRef.current === null) {
      const step = () => {
        const container = trackListRef.current;
        if (!container) {
          wheelRafRef.current = null;
          return;
        }
        container.scrollTop += wheelVelRef.current;
        wheelVelRef.current *= 0.88;
        if (Math.abs(wheelVelRef.current) > 0.4) {
          wheelRafRef.current = requestAnimationFrame(step);
        } else {
          wheelVelRef.current = 0;
          wheelRafRef.current = null;
        }
      };
      wheelRafRef.current = requestAnimationFrame(step);
    }
  }, []);

  const navigateWithCushion = useCallback(
    (nextScreen: Screen, label: string, holdMs = 660, beforeShow?: () => void) => {
      const effectiveHoldMs = Math.max(660, holdMs);
      setLoadingCushion({ active: true, phase: 'enter', label });
      window.setTimeout(() => {
        beforeShow?.();
        setScreen(nextScreen);
        setLoadingCushion({ active: true, phase: 'exit', label });
        window.setTimeout(() => {
          setLoadingCushion({ active: false, phase: 'enter', label: '' });
        }, 660);
      }, effectiveHoldMs);
    },
    [],
  );

  const handleTitleConfirm = useCallback(() => {
    synthSfx.playUiClick();
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(STORAGE_NOTICE_DISMISSED_KEY) === 'true';
    } catch {
      dismissed = false;
    }
    if (dismissed) {
      navigateWithCushion('select', 'TRACK LIST', 660);
    } else {
      noticeProceedAfterCloseRef.current = true;
      setShowNoticeModal(true);
    }
  }, [navigateWithCushion]);

  const closeNoticeModal = useCallback(() => {
    if (dontShowNoticeAgain) {
      try {
        localStorage.setItem(STORAGE_NOTICE_DISMISSED_KEY, 'true');
      } catch {
        // Ignore storage quota errors
      }
    }
    setShowNoticeModal(false);
    synthSfx.playUiClick();
    if (noticeProceedAfterCloseRef.current) {
      noticeProceedAfterCloseRef.current = false;
      navigateWithCushion('select', 'TRACK LIST', 660);
    }
  }, [dontShowNoticeAgain, navigateWithCushion]);

  const enterFromIntro = useCallback(() => {
    if (bootIntro !== 'ready') return;
    synthSfx.playUiClick();
    navigateWithCushion('title', 'TITLE', 660, () => {
      setBootIntro('done');
    });
  }, [bootIntro, navigateWithCushion]);

  const startPlay = () => {
    synthSfx.playUiClick();
    navigateWithCushion('play', 'NIAH BEAT CHEST', 420, () => {
      setPlaySessionKey((k) => k + 1);
      setIsPaused(false);
      setLastResult(null);
      hudStore.reset();

      if (selectedSong.youtubeId) {
        setIsStarted(false);
        setYtStatus('loading');
        setYtStatusDetail('유튜브 플레이어를 준비 중입니다...');
      } else {
        setIsStarted(true);
        setYtStatus('idle');
      }
    });
  };

  const handleTogglePause = useCallback(() => {
    setIsPaused((prev) => {
      const next = !prev;
      if (next) setPauseMenuIdx(0);
      if (ytController) {
        if (next) ytController.pause();
        else ytController.play();
      }
      return next;
    });
  }, [ytController]);

  // Global keyboard navigation (Intro Press Any Key, Title, Song Select, Pause, Result, Notice/Settings)
  useEffect(() => {
    if (bootIntro !== 'done') {
      if (bootIntro !== 'ready' || loadingCushion.active) return;
      const onIntroKey = (e: KeyboardEvent) => {
        e.preventDefault();
        enterFromIntro();
      };
      window.addEventListener('keydown', onIntroKey);
      return () => window.removeEventListener('keydown', onIntroKey);
    }
    if (loadingCushion.active || listeningLane !== null) return;

    const handleGlobalKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' && (e.target as HTMLInputElement).type !== 'checkbox' && (e.target as HTMLInputElement).type !== 'range') {
        return;
      }

      if (showNoticeModal) {
        if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') {
          e.preventDefault();
          closeNoticeModal();
        }
        return;
      }

      if (showCreditsModal) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setShowCreditsModal(false);
        }
        return;
      }

      if (showContactModal) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setShowContactModal(false);
        }
        return;
      }

      if (showSettingsModal) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setShowSettingsModal(false);
        }
        return;
      }

      if (screen === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleTitleConfirm();
        } else if (e.key.toLowerCase() === 'i') {
          e.preventDefault();
          synthSfx.playUiClick();
          noticeProceedAfterCloseRef.current = false;
          setShowNoticeModal(true);
        }
        return;
      }

      if (screen === 'select') {
        if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
          e.preventDefault();
          const idx = allSongs.findIndex((s) => s.id === selectedSongId);
          const nextIdx = (idx - 1 + allSongs.length) % allSongs.length;
          synthSfx.playUiClick();
          setSelectedSongId(allSongs[nextIdx].id);
          setSelectedKeyMode(allSongs[nextIdx].lanes);
        } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
          e.preventDefault();
          const idx = allSongs.findIndex((s) => s.id === selectedSongId);
          const nextIdx = (idx + 1) % allSongs.length;
          synthSfx.playUiClick();
          setSelectedSongId(allSongs[nextIdx].id);
          setSelectedKeyMode(allSongs[nextIdx].lanes);
        } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
          e.preventDefault();
          const idx = DIFFICULTY_TIERS.findIndex((t) => t.id === selectedTier);
          const nextIdx = (idx - 1 + DIFFICULTY_TIERS.length) % DIFFICULTY_TIERS.length;
          synthSfx.playUiClick();
          setSelectedTier(DIFFICULTY_TIERS[nextIdx].id);
        } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
          e.preventDefault();
          const idx = DIFFICULTY_TIERS.findIndex((t) => t.id === selectedTier);
          const nextIdx = (idx + 1) % DIFFICULTY_TIERS.length;
          synthSfx.playUiClick();
          setSelectedTier(DIFFICULTY_TIERS[nextIdx].id);
        } else if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
          e.preventDefault();
          const mode = KEY_MODES[Number(e.key) - 1];
          if (mode === 4) {
            synthSfx.playUiClick();
            setSelectedKeyMode(mode);
          }
        } else if (e.key === '[') {
          e.preventDefault();
          setSettings((prev) => ({
            ...prev,
            scrollSpeed: Math.max(1.0, Math.round((prev.scrollSpeed - 0.5) * 10) / 10),
          }));
        } else if (e.key === ']') {
          e.preventDefault();
          setSettings((prev) => ({
            ...prev,
            scrollSpeed: Math.min(9.0, Math.round((prev.scrollSpeed + 0.5) * 10) / 10),
          }));
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startPlay();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          synthSfx.playUiClick();
          navigateWithCushion('title', 'RETURNING TO TITLE...', 420);
        }
        return;
      }

      if (screen === 'play' && isPaused) {
        if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
          e.preventDefault();
          synthSfx.playUiClick();
          setPauseMenuIdx((prev) => (prev - 1 + 3) % 3);
        } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
          e.preventDefault();
          synthSfx.playUiClick();
          setPauseMenuIdx((prev) => (prev + 1) % 3);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          synthSfx.playUiClick();
          if (pauseMenuIdx === 0) handleTogglePause();
          else if (pauseMenuIdx === 1) startPlay();
          else {
            ytController?.pause();
            setIsStarted(false);
            navigateWithCushion('select', 'RETURNING TO TRACK LIST...', 480);
          }
        }
        return;
      }

      if (screen === 'result') {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key.toLowerCase() === 'a' || e.key.toLowerCase() === 'd') {
          e.preventDefault();
          synthSfx.playUiClick();
          setResultMenuIdx((prev) => (prev === 0 ? 1 : 0));
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          synthSfx.playUiClick();
          if (resultMenuIdx === 0) startPlay();
          else navigateWithCushion('select', 'LOADING TRACK LIST...', 480);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          synthSfx.playUiClick();
          navigateWithCushion('select', 'LOADING TRACK LIST...', 480);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [
    bootIntro,
    enterFromIntro,
    handleTitleConfirm,
    loadingCushion.active,
    listeningLane,
    showNoticeModal,
    showCreditsModal,
    showContactModal,
    showSettingsModal,
    screen,
    allSongs,
    selectedSongId,
    selectedTier,
    isPaused,
    pauseMenuIdx,
    resultMenuIdx,
    closeNoticeModal,
    navigateWithCushion,
    handleTogglePause,
    ytController,
  ]);

  const handleAdjustOffset = useCallback((deltaMs: number) => {
    setSettings((prev) => ({
      ...prev,
      offsetMs: Math.max(-300, Math.min(300, prev.offsetMs + deltaMs)),
    }));
  }, []);

  const handleYtStatusChange = useCallback(
    (status: YouTubePlayStatus, detail?: string) => {
      setYtStatus(status);
      setYtStatusDetail(detail ?? '');
      if (status === 'playing' && !isPaused) {
        setIsStarted(true);
      } else if (status === 'ad_suspected') {
        setIsStarted(false);
      }
    },
    [isPaused],
  );

  const getYtStatusLabel = (status: YouTubePlayStatus, detail: string) => {
    switch (status) {
      case 'loading':
        return detail || '영상 준비 중...';
      case 'playing':
        return '영상 재생 중';
      case 'paused':
        return '영상 일시정지 중';
      case 'buffering':
        return '영상 버퍼링 중...';
      case 'ended':
        return '영상 재생 종료';
      case 'ad_suspected':
        return detail || '광고 재생 중...';
      case 'error':
        return detail || '유튜브 플레이어 오류';
      case 'idle':
      default:
        return detail || '영상 대기 중';
    }
  };

  const handleFinish = useCallback(
    (result: PlayResult) => {
      setIsStarted(false);
      navigateWithCushion('result', 'STAGE CLEAR', 660, () => {
        setLastResult({
          ...result,
          songTitle: selectedSong.title,
          artist: selectedSong.artist,
        });
      });
    },
    [navigateWithCushion, selectedSong.title, selectedSong.artist],
  );

  const handleManualPlayStart = useCallback(() => {
    if (ytController) {
      ytController.unMute();
      ytController.setVolume(settings.youtubeVolume);
      ytController.seekTo(0);
      ytController.play();
    }
    setIsStarted(true);
  }, [ytController, settings.youtubeVolume]);

  const handleContactSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmedMsg = contactMessage.trim();
      if (!trimmedMsg) {
        setContactFeedback({ ok: false, text: '내용을 입력해 주세요.' });
        return;
      }
      if (!WEB3FORMS_ACCESS_KEY) {
        setContactFeedback({
          ok: false,
          text: 'Web3Forms Access Key가 아직 설정되지 않았습니다. (src/config/contact.ts)',
        });
        return;
      }

      setContactSubmitting(true);
      setContactFeedback(null);
      try {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            access_key: WEB3FORMS_ACCESS_KEY,
            subject:
              contactType === 'comment'
                ? `[NIAH'S BEAT CHEST] 코멘트 / 건의사항`
                : `[NIAH'S BEAT CHEST] 개발자 문의 메일`,
            name: contactName.trim() || '익명 생존자',
            email: contactEmail.trim() || 'noreply@niahs-beat-chest.local',
            message: trimmedMsg,
            from_name: "NiaH's Beat Chest",
          }),
        });
        const data = (await res.json()) as { success?: boolean; message?: string };
        if (res.ok && data.success) {
          setContactFeedback({
            ok: true,
            text:
              contactType === 'comment'
                ? '코멘트가 정상적으로 전달되었습니다. 감사합니다!'
                : '문의 메일이 정상적으로 발송되었습니다.',
          });
          setContactMessage('');
        } else {
          setContactFeedback({
            ok: false,
            text: data.message || '전송에 실패했습니다. 잠시 후 다시 시도해 주세요.',
          });
        }
      } catch {
        setContactFeedback({
          ok: false,
          text: '네트워크 오류로 전송하지 못했습니다.',
        });
      } finally {
        setContactSubmitting(false);
      }
    },
    [contactType, contactName, contactEmail, contactMessage],
  );

  const resultEmoticonSrc = useMemo(() => {
    if (!lastResult) return assetUrl('images/emoticons/niah00.png');
    if (lastResult.isFullCombo || lastResult.grade === 'H' || lastResult.grade === 'G') {
      return assetUrl('images/emoticons/niah04.png');
    }
    if (lastResult.grade === 'F' || lastResult.grade === 'E' || lastResult.grade === 'D') {
      return assetUrl('images/emoticons/niah02.png');
    }
    return assetUrl('images/emoticons/niah06.png');
  }, [lastResult]);

  return (
    <div className="app-shell" data-screen={screen}>
      {/* Dynamic Background Layers */}
      <div className="bg-neon-lanes" aria-hidden="true">
        {NEON_WIRES.map((wire, idx) => (
          <div key={idx} className={`neon-wire ${wire.cyan ? 'cyan' : ''}`}>
            <div
              className="wire-drop"
              style={{
                animationDuration: wire.duration,
                animationDelay: wire.delay,
              }}
            />
          </div>
        ))}
      </div>
      <div className="bg-pixel-mosaic" aria-hidden="true">
        {Array.from({ length: 48 }).map((_, idx) => (
          <div
            key={idx}
            className="mosaic-tile"
            style={{
              background: MOSAIC_COLORS[(idx * 5 + (idx % 3)) % MOSAIC_COLORS.length],
              opacity: idx < 16 ? 0.45 : idx < 32 ? 0.72 : 0.95,
            }}
          />
        ))}
      </div>
      <div className="bg-neon-art-title" aria-hidden="true">
        <span className="line-top">NIAH&apos;S</span>
        <span className="line-mid">BEAT</span>
        <span className="line-bot">CHEST</span>
      </div>

      {/* Top Bar */}
      <header className="top-nav">
        <div
          className="brand-lockup"
          onClick={() => {
            synthSfx.playUiClick();
            setIsStarted(false);
            ytController?.pause();
            navigateWithCushion('title', 'RETURNING TO TITLE...', 320);
          }}
        >
          <div className="brand-chip" aria-hidden="true">
            <img src={assetUrl('favicon.svg')} alt="NBC" style={{ width: '100%', height: '100%', display: 'block' }} />
          </div>
          <div>
            <div className="brand-title-row">
              <span className="brand-title-main">니아의 비트주머니</span>
              <span className="brand-tag">BEAT CHEST</span>
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
              NiaH&apos;s Beat Chest · Non-Commercial Fan Game
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <div className="skew-badge nav-inventory-badge" style={{ background: 'var(--neon-pink-soft)', color: '#ff85c0' }}>
            <span>INVENTORY 4K/8K</span>
          </div>
          <button
            className="btn-arcade"
            style={{ padding: '8px 12px', fontSize: '0.82rem' }}
            onClick={() => {
              synthSfx.playUiClick();
              setContactFeedback(null);
              setShowContactModal(true);
            }}
          >
            <MessageSquare size={15} />
            문의/코멘트
          </button>
          <button
            className="btn-arcade"
            style={{ padding: '8px 12px', fontSize: '0.82rem' }}
            onClick={() => {
              synthSfx.playUiClick();
              setShowCreditsModal(true);
            }}
          >
            <Award size={15} />
            크레딧
          </button>
          <button
            className="btn-arcade"
            style={{ padding: '8px 14px', fontSize: '0.85rem' }}
            onClick={() => {
              synthSfx.playUiClick();
              setShowSettingsModal(true);
            }}
          >
            <SettingsIcon size={16} />
            설정
          </button>
        </div>
      </header>

      {/* SCREEN 1: TITLE */}
      {screen === 'title' && (
        <main className="title-hero screen-enter">
          <div>
            <div className="skew-badge" style={{ background: 'var(--neon-cyan-soft)', color: 'var(--neon-cyan)' }}>
              <span>ETERNAL RETURN FAN PROJECT</span>
            </div>
            <h1 className="title-heading">
              &ldquo;게임... 할래?&rdquo;
            </h1>
            <div
              className="font-arcade"
              style={{
                fontSize: '0.88rem',
                color: 'var(--neon-cyan)',
                marginBottom: 14,
                letterSpacing: '0.03em',
              }}
            >
              NIAH&apos;S BEAT CHEST — Beat(비트) + Chest(상자 · 담는 것)
            </div>
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.78, fontSize: '1.05rem', maxWidth: 600, marginBottom: 32 }}>
              이터널 리턴 &apos;니아(NiaH)&apos; 테마의 비영리·비공식 2차 창작 리듬게임입니다.
              <br />
              공식 유튜브 임베드 재생과 출처 표기를 통해 2차 창작 가이드라인을 준수하고자 노력하였으며,
              권리자의 요청이 있을 경우 즉시 수정 및 중단됩니다.
              <br />
              이 게임은 이터널 리턴의 공식 게임이 아니며, 팬메이드 게임임을 밝힙니다.
            </p>

            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <button
                className="btn-arcade btn-primary"
                style={{ padding: '16px 32px', fontSize: '1.15rem' }}
                onClick={handleTitleConfirm}
              >
                <Gamepad2 size={20} />
                확인했습니다
              </button>
              <button
                className="btn-arcade"
                onClick={() => {
                  synthSfx.playUiClick();
                  noticeProceedAfterCloseRef.current = false;
                  setShowNoticeModal(true);
                }}
              >
                <Info size={18} />
                서비스 이용 안내
              </button>
            </div>
          </div>

          <div className="glass-panel niah-console-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14, alignItems: 'center' }}>
              <span className="font-arcade" style={{ fontSize: '0.82rem', color: 'var(--neon-pink)' }}>
                NIAH&apos;S INVENTORY // READY
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--neon-cyan)' }} title="BATTERY 100%">
                <BatteryCharging size={20} />
              </span>
            </div>
            <div className="console-screen">
              <div className="neon-speech-bar">&ldquo;뭘 봐, 허접아. 어서 스타트 눌러.&rdquo;</div>
              <div className="title-chibi-stage">
                <div className="title-chibi-halo" aria-hidden="true" />
                <img src={assetUrl('images/emoticons/niah00.png')} alt="NiaH Chibi" className="title-chibi-figure" />
              </div>

              {/* NiaH-inspired 4-lane capsule note preview */}
              <div className="arrow-preview-lanes" aria-hidden="true">
                <div className="capsule-note-chip" style={{ animationDelay: '0s' }} />
                <div className="capsule-note-chip cyan" style={{ animationDelay: '0.48s' }} />
                <div className="capsule-note-chip cyan" style={{ animationDelay: '0.96s' }} />
                <div className="capsule-note-chip" style={{ animationDelay: '1.44s' }} />
              </div>

              <div className="niah-watermark">NIAH</div>
            </div>
          </div>
        </main>
      )}

      {/* SCREEN 2: MOBILE SONG SELECT (Left: Video + [Title|Desc], Right: Scroll List + [Controls|Start]) */}
      {screen === 'select' && isMobileViewport && (
        <main className="mobile-select-shell screen-enter">
          <div className="mobile-select-left">
            <div className="track-preview-frame">
              {selectedSong.youtubeId ? (
                previewVideoId === selectedSong.youtubeId ? (
                  <YouTubeStage
                    key="m-preview-stage"
                    videoId={previewVideoId}
                    volume={settings.youtubeVolume}
                    expectedDurationSec={selectedSong.expectedDurationSec}
                    autoplay={false}
                    loop
                    showControls
                    onStatusChange={(st) => setPreviewPlaying(st === 'playing')}
                    onControllerReady={setPreviewController}
                  />
                ) : (
                  <img
                    src={`https://i.ytimg.com/vi/${selectedSong.youtubeId}/hqdefault.jpg`}
                    alt={selectedSong.videoTitle}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                )
              ) : (
                <div className="yt-stage-synth-placeholder" style={{ padding: 6 }}>
                  <div className="synth-face" style={{ fontSize: '1.35rem' }}>(¿σ.σ)</div>
                  <p style={{ fontSize: '0.76rem', margin: '4px 0' }}>{selectedSong.videoTitle}</p>
                </div>
              )}
            </div>

            <div className="mobile-select-meta">
              <div className="glass-panel" style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ fontWeight: 800, fontSize: '0.78rem', lineHeight: 1.3 }}>{selectedSong.videoTitle}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--neon-cyan)', marginTop: 4 }}>
                  {selectedSong.channelName}
                </div>
              </div>
              <div className="track-desc-box mobile-desc-clamp">
                {selectedSong.videoDescription}
              </div>
            </div>
          </div>

          <div className="mobile-select-right">
            <div className="glass-panel" style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              <div className="mobile-track-list-scroll">
                {allSongs.map((song) => (
                  <div
                    key={song.id}
                    className={`mobile-track-row ${song.id === selectedSong.id ? 'active' : ''}`}
                    onClick={() => {
                      synthSfx.playUiClick();
                      setSelectedSongId(song.id);
                      setSelectedKeyMode(song.lanes);
                      if (song.youtubeId) previewController?.loadVideo(song.youtubeId);
                    }}
                  >
                    <span style={{ fontWeight: 700, fontSize: '0.78rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {song.title}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--neon-cyan)', flexShrink: 0 }}>
                      {song.artist.split('·')[0].trim()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mobile-controls-wireframe">
              <div className="glass-panel" style={{ padding: '7px 8px' }}>
                <div className="mobile-btn-matrix">
                  <button
                    type="button"
                    className={`tier-btn tier-GOLD ${selectedTier === 'GOLD' ? 'active' : ''}`}
                    style={{ padding: '5px 2px', fontSize: '0.7rem' }}
                    onClick={() => { synthSfx.playUiClick(); setSelectedTier('GOLD'); }}
                  >
                    골드
                  </button>
                  <button
                    type="button"
                    className={`tier-btn tier-DIAMOND ${selectedTier === 'DIAMOND' ? 'active' : ''}`}
                    style={{ padding: '5px 2px', fontSize: '0.7rem' }}
                    onClick={() => { synthSfx.playUiClick(); setSelectedTier('DIAMOND'); }}
                  >
                    다이아
                  </button>
                  <button
                    type="button"
                    className={`btn-arcade ${selectedKeyMode === 4 ? 'btn-primary' : ''}`}
                    style={{ padding: '5px 2px', fontSize: '0.7rem', borderRadius: 8 }}
                    onClick={() => { synthSfx.playUiClick(); setSelectedKeyMode(4); }}
                  >
                    4키
                  </button>
                  <button
                    type="button"
                    disabled
                    title="현재 4키만 지원됩니다"
                    className="btn-arcade"
                    style={{ padding: '5px 2px', fontSize: '0.7rem', borderRadius: 8, opacity: 0.35, cursor: 'not-allowed', filter: 'grayscale(0.7)' }}
                  >
                    5키
                  </button>

                  <button
                    type="button"
                    className={`tier-btn tier-MITHRIL ${selectedTier === 'MITHRIL' ? 'active' : ''}`}
                    style={{ padding: '5px 2px', fontSize: '0.7rem' }}
                    onClick={() => { synthSfx.playUiClick(); setSelectedTier('MITHRIL'); }}
                  >
                    미스릴
                  </button>
                  <button
                    type="button"
                    className={`tier-btn tier-ETERNITY ${selectedTier === 'ETERNITY' ? 'active' : ''}`}
                    style={{ padding: '5px 2px', fontSize: '0.7rem' }}
                    onClick={() => { synthSfx.playUiClick(); setSelectedTier('ETERNITY'); }}
                  >
                    이터니티
                  </button>
                  <button
                    type="button"
                    disabled
                    title="현재 4키만 지원됩니다"
                    className="btn-arcade"
                    style={{ padding: '5px 2px', fontSize: '0.7rem', borderRadius: 8, opacity: 0.35, cursor: 'not-allowed', filter: 'grayscale(0.7)' }}
                  >
                    6키
                  </button>
                  <button
                    type="button"
                    disabled
                    title="현재 4키만 지원됩니다"
                    className="btn-arcade"
                    style={{ padding: '5px 2px', fontSize: '0.7rem', borderRadius: 8, opacity: 0.35, cursor: 'not-allowed', filter: 'grayscale(0.7)' }}
                  >
                    8키
                  </button>
                </div>
              </div>

              <div className="mobile-right-col">
                <div className="mobile-speed-box">
                  <button
                    type="button"
                    className="mobile-speed-step"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        scrollSpeed: Math.max(1.0, Math.round((prev.scrollSpeed - 0.5) * 10) / 10),
                      }))
                    }
                  >
                    -
                  </button>
                  <span style={{ color: 'var(--neon-cyan)' }}>{settings.scrollSpeed.toFixed(1)}</span>
                  <button
                    type="button"
                    className="mobile-speed-step"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        scrollSpeed: Math.min(9.0, Math.round((prev.scrollSpeed + 0.5) * 10) / 10),
                      }))
                    }
                  >
                    +
                  </button>
                </div>
                <button
                  className="btn-arcade btn-primary"
                  style={{ padding: 0, borderRadius: 12 }}
                  onClick={startPlay}
                  aria-label="게임 시작"
                >
                  <Play size={22} />
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* SCREEN 2: DESKTOP SONG SELECT */}
      {screen === 'select' && !isMobileViewport && (
        <main className="select-layout screen-enter">
          <section className="glass-panel" style={{ padding: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <h2 className="font-arcade" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Music size={20} color="#ff3b9a" />
                트랙 리스트 ({allSongs.length})
              </h2>
              <div style={{ display: 'flex', gap: 4 }}>
                {(
                  [
                    { id: 'title', label: '이름순' },
                    { id: 'bpm', label: 'BPM' },
                    { id: 'duration', label: '길이' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`btn-arcade ${sortMode === opt.id ? 'btn-primary' : ''}`}
                    style={{ padding: '4px 9px', fontSize: '0.72rem', borderRadius: 8 }}
                    onClick={() => {
                      synthSfx.playUiClick();
                      setSortMode(opt.id);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              <button
                type="button"
                className={`btn-arcade ${selectedChannel === 'ALL' ? 'btn-primary' : ''}`}
                style={{ padding: '5px 11px', fontSize: '0.76rem', borderRadius: 999 }}
                onClick={() => {
                  synthSfx.playUiClick();
                  setSelectedChannel('ALL');
                }}
              >
                전체
              </button>
              <button
                type="button"
                className={`btn-arcade ${selectedChannel === 'FAV' ? 'btn-primary' : ''}`}
                style={{
                  padding: '5px 11px',
                  fontSize: '0.76rem',
                  borderRadius: 999,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
                onClick={() => {
                  synthSfx.playUiClick();
                  setSelectedChannel('FAV');
                  const firstFav = BUILTIN_SONGS.find((s) => favoriteIds.includes(s.id));
                  if (firstFav && !favoriteIds.includes(selectedSong.id)) {
                    setSelectedSongId(firstFav.id);
                  }
                }}
              >
                <Star size={13} fill={selectedChannel === 'FAV' ? '#ffd166' : 'none'} color="#ffd166" />
                <span>즐겨찾기 ({favoriteIds.length})</span>
              </button>
              {availableChannels.map((ch) => {
                const avatar = CHANNEL_AVATARS[ch];
                const isActive = selectedChannel === ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    className={`btn-arcade ${isActive ? 'btn-primary' : ''}`}
                    style={{
                      padding: '4px 10px 4px 5px',
                      fontSize: '0.76rem',
                      borderRadius: 999,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                    onClick={() => {
                      synthSfx.playUiClick();
                      setSelectedChannel(ch);
                      const firstMatch = BUILTIN_SONGS.find((s) => s.channelName === ch);
                      if (firstMatch && selectedSong.channelName !== ch) {
                        setSelectedSongId(firstMatch.id);
                      }
                    }}
                  >
                    {avatar && (
                      <img
                        src={avatar}
                        alt={ch}
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          objectFit: 'cover',
                          border: '1px solid rgba(255,255,255,0.35)',
                        }}
                      />
                    )}
                    <span>{ch}</span>
                  </button>
                );
              })}
            </div>

            <div
              ref={trackListRef}
              className="track-list-scroll"
              onWheel={handleTrackListWheel}
            >
              {selectionRect.visible && (
                <div
                  className="song-selection-frame"
                  style={{
                    transform: `translateY(${selectionRect.top}px)`,
                    height: `${selectionRect.height}px`,
                  }}
                  aria-hidden="true"
                />
              )}
              {allSongs.length === 0 ? (
                <div
                  style={{
                    padding: '42px 16px',
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    fontSize: '0.88rem',
                    lineHeight: 1.7,
                  }}
                >
                  즐겨찾기한 곡이 없습니다.
                  <br />
                  곡 카드의 ★ 버튼을 눌러 즐겨찾기에 추가해 보세요.
                </div>
              ) : (
                allSongs.map((song) => {
                  const isFav = favoriteIds.includes(song.id);
                  return (
                    <div
                      key={song.id}
                      ref={(el) => {
                        cardRefs.current[song.id] = el;
                      }}
                      className={`song-card ${song.id === selectedSong.id ? 'active' : ''}`}
                      onClick={() => {
                        synthSfx.playUiClick();
                        setSelectedSongId(song.id);
                        setSelectedKeyMode(song.lanes);
                        if (song.youtubeId) previewController?.loadVideo(song.youtubeId);
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                          <button
                            type="button"
                            aria-label={isFav ? '즐겨찾기 해제' : '즐겨찾기 추가'}
                            title={isFav ? '즐겨찾기 해제' : '즐겨찾기 추가'}
                            onClick={(e) => {
                              e.stopPropagation();
                              synthSfx.playUiClick();
                              toggleFavorite(song.id);
                            }}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              padding: 4,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              color: isFav ? '#ffd166' : 'rgba(255,255,255,0.32)',
                            }}
                          >
                            <Star size={16} fill={isFav ? '#ffd166' : 'none'} />
                          </button>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: '1rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {song.title}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                              {song.artist} · {song.sourceLabel}
                            </div>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <span
                            className="skew-badge"
                            style={{
                              background: song.lanes === 6 ? 'var(--neon-cyan-soft)' : 'var(--neon-pink-soft)',
                              color: song.lanes === 6 ? 'var(--neon-cyan)' : '#ff85c0',
                            }}
                          >
                            <span>{song.difficultyLabel}</span>
                          </span>
                          <div className="font-arcade" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>
                            {song.tierOsuUrls ? `${song.bpm} BPM` : '채보 준비중'}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Selected track summary + Play button */}
            <div
              style={{
                marginTop: 18,
                paddingTop: 16,
                borderTop: '1px solid rgba(255,255,255,0.1)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                키 모드: <strong style={{ color: '#fff' }}>{parsedChart.lanes}K</strong> · 총 노트:{' '}
                <strong style={{ color: '#fff' }}>{parsedChart.notes.length}</strong> (롱노트 {parsedChart.holdCount})
              </div>
              <button className="btn-arcade btn-primary" onClick={startPlay}>
                <Play size={18} />
                게임 시작
              </button>
            </div>
          </section>

          {/* Selected Track Preview, Info & Quick Play Settings */}
          <section className="glass-panel" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="font-arcade" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Tv size={20} color="#3df5ff" />
                트랙 정보 &amp; 세팅
              </h2>
              <span className="skew-badge" style={{ background: 'var(--neon-pink-soft)', color: '#ff85c0' }}>
                <span>{selectedSong.difficultyLabel}</span>
              </span>
            </div>

            <div key={selectedSong.id} className="track-briefing-body">
              {/* Video / Track Preview Screen */}
              <div className="track-preview-frame">
                {selectedSong.youtubeId ? (
                  previewVideoId === selectedSong.youtubeId ? (
                    <YouTubeStage
                      key="preview-stage"
                      videoId={previewVideoId}
                      volume={settings.youtubeVolume}
                      expectedDurationSec={selectedSong.expectedDurationSec}
                      autoplay={shouldAutoplayYoutube}
                      loop
                      showControls
                      onStatusChange={(st) => setPreviewPlaying(st === 'playing')}
                      onControllerReady={setPreviewController}
                    />
                  ) : (
                    <img
                      src={`https://i.ytimg.com/vi/${selectedSong.youtubeId}/hqdefault.jpg`}
                      alt={selectedSong.videoTitle}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  )
                ) : (
                  <div className="yt-stage-synth-placeholder">
                    <div className="synth-badge">SYNTH TRACK PREVIEW</div>
                    <div className="synth-face">(¿σ.σ)</div>
                    <p>{selectedSong.videoTitle}</p>
                    <span>{selectedSong.bpm} BPM · {parsedChart.lanes}KEY</span>
                  </div>
                )}
              </div>

              {selectedSong.youtubeId && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {previewPlaying ? '미리보기 재생 중' : '영상의 재생 버튼을 눌러 미리듣기'}
                  </span>
                  <button
                    type="button"
                    className="btn-arcade"
                    style={{ padding: '5px 12px', fontSize: '0.78rem', borderRadius: 8 }}
                    onClick={() => {
                      if (!previewController) return;
                      if (previewPlaying) {
                        previewController.pause();
                        setPreviewPlaying(false);
                      } else {
                        previewController.play();
                        setPreviewPlaying(true);
                      }
                    }}
                  >
                    {previewPlaying ? <Pause size={14} /> : <Play size={14} />}
                    {previewPlaying ? '일시정지' : '미리듣기 재생'}
                  </button>
                </div>
              )}

              {/* Video Title, Uploader, Description */}
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.05rem', lineHeight: 1.35 }}>
                  {selectedSong.videoTitle}
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.82rem',
                    color: 'var(--neon-cyan)',
                    marginTop: 4,
                  }}
                >
                  <User size={14} />
                  <span>{selectedSong.channelName}</span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 6, flexShrink: 0 }}>영상 설명</div>
                <div className="track-desc-box">{selectedSong.videoDescription}</div>
              </div>

              {/* Difficulty Tier (Gold / Diamond / Mithril / Eternity) */}
              <div style={{ paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.1)', flexShrink: 0 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 8 }}>난이도 선택</div>
                <div className="tier-grid">
                  {DIFFICULTY_TIERS.map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      className={`tier-btn tier-${tier.id} ${selectedTier === tier.id ? 'active' : ''}`}
                      onClick={() => {
                        synthSfx.playUiClick();
                        setSelectedTier(tier.id);
                      }}
                    >
                      {tier.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Key Mode Selection (4K / 5K / 6K / 8K) */}
              <div style={{ flexShrink: 0 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 8 }}>키 선택</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                  {KEY_MODES.map((mode) => {
                    const isDisabled = mode !== 4;
                    return (
                      <button
                        key={mode}
                        type="button"
                        disabled={isDisabled}
                        title={isDisabled ? '현재 4키만 지원됩니다' : undefined}
                        className={`btn-arcade ${selectedKeyMode === mode ? 'btn-primary' : ''}`}
                        style={{
                          padding: '9px 6px',
                          fontSize: '0.86rem',
                          borderRadius: 10,
                          ...(isDisabled ? { opacity: 0.35, cursor: 'not-allowed', filter: 'grayscale(0.7)' } : {}),
                        }}
                        onClick={() => {
                          if (isDisabled) return;
                          synthSfx.playUiClick();
                          setSelectedKeyMode(mode);
                        }}
                      >
                        {mode}키
                      </button>
                    );
                  })}
                </div>
              </div>

              <label style={{ fontSize: '0.85rem', fontWeight: 700, flexShrink: 0 }}>
                배속 설정: <strong style={{ color: 'var(--neon-cyan)' }}>{settings.scrollSpeed.toFixed(1)}x</strong>
                <input
                  type="range"
                  className="niah-slider"
                  min={1.0}
                  max={9.0}
                  step={0.05}
                  value={settings.scrollSpeed}
                  style={sliderPctStyle(settings.scrollSpeed, 1.0, 9.0)}
                  onChange={(e) => setSettings({ ...settings, scrollSpeed: Number(e.target.value) })}
                />
              </label>
            </div>
          </section>
        </main>
      )}

      {/* SCREEN 3A: MOBILE PORTRAIT GAMEPLAY (Top Video + HUD, Bottom Full Unified Lanes) */}
      {screen === 'play' && isMobileViewport && isPortrait && (
        <main className="portrait-play-shell">
          <div className="portrait-top-bar">
            <YouTubeStage
              key={`yt-port-${selectedSong.id}-${playSessionKey}`}
              videoId={selectedSong.youtubeId}
              volume={settings.youtubeVolume}
              expectedDurationSec={selectedSong.expectedDurationSec}
              autoplay={false}
              showControls
              onStatusChange={handleYtStatusChange}
              onControllerReady={setYtController}
            />
            <MobilePortraitHudStrip
              showStartButton={false}
              onTogglePause={handleTogglePause}
              onManualStart={handleManualPlayStart}
            />
          </div>

          <div className="portrait-lane-wrap">
            <RhythmCanvas
              key={`canvas-port-${selectedSong.id}-${playSessionKey}`}
              chart={parsedChart}
              settings={settings}
              isYoutubeMode={Boolean(selectedSong.youtubeId)}
              ytController={ytController}
              ytStatus={ytStatus}
              isPaused={isPaused}
              isStarted={isStarted}
              canvasClassName="portrait-canvas"
              onHudUpdate={hudStore.set}
              onFinish={handleFinish}
              onTogglePause={handleTogglePause}
              onAdjustOffset={handleAdjustOffset}
            />
          </div>

          {isPaused && (
            <div className="modal-backdrop">
              <div className="glass-panel" style={{ padding: 24, textAlign: 'center', minWidth: 260 }}>
                <h2 className="font-arcade" style={{ marginTop: 0 }}>PAUSED</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button className="btn-arcade btn-primary" onClick={handleTogglePause}>
                    <Play size={16} /> 계속하기
                  </button>
                  <button className="btn-arcade" onClick={startPlay}>
                    <RotateCcw size={16} /> 다시 시작
                  </button>
                  <button
                    className="btn-arcade"
                    onClick={() => {
                      ytController?.pause();
                      setIsStarted(false);
                      navigateWithCushion('select', 'RETURNING TO TRACK LIST...', 340);
                    }}
                  >
                    선곡 화면으로
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* SCREEN 3B: MOBILE LANDSCAPE SPLIT-LANE GAMEPLAY */}
      {screen === 'play' && isMobileViewport && !isPortrait && (
        <main className="split-play-shell">
          <RhythmCanvas
            key={`canvas-split-${selectedSong.id}-${playSessionKey}`}
            chart={parsedChart}
            settings={settings}
            isYoutubeMode={Boolean(selectedSong.youtubeId)}
            ytController={ytController}
            ytStatus={ytStatus}
            isPaused={isPaused}
            isStarted={isStarted}
            splitMode
            centerSlot={
              <>
                <MobileLandscapeHudStrip
                  showStartButton={false}
                  onTogglePause={handleTogglePause}
                  onManualStart={handleManualPlayStart}
                />

                <YouTubeStage
                  key={`yt-split-${selectedSong.id}-${playSessionKey}`}
                  videoId={selectedSong.youtubeId}
                  volume={settings.youtubeVolume}
                  expectedDurationSec={selectedSong.expectedDurationSec}
                  autoplay={false}
                  showControls
                  onStatusChange={handleYtStatusChange}
                  onControllerReady={setYtController}
                />
              </>
            }
            onHudUpdate={hudStore.set}
            onFinish={handleFinish}
            onTogglePause={handleTogglePause}
            onAdjustOffset={handleAdjustOffset}
          />
          {isPaused && (
            <div className="modal-backdrop">
              <div className="glass-panel" style={{ padding: 24, textAlign: 'center', minWidth: 260 }}>
                <h2 className="font-arcade" style={{ marginTop: 0 }}>PAUSED</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button className="btn-arcade btn-primary" onClick={handleTogglePause}>
                    <Play size={16} /> 계속하기
                  </button>
                  <button className="btn-arcade" onClick={startPlay}>
                    <RotateCcw size={16} /> 다시 시작
                  </button>
                  <button
                    className="btn-arcade"
                    onClick={() => {
                      ytController?.pause();
                      setIsStarted(false);
                      navigateWithCushion('select', 'RETURNING TO TRACK LIST...', 340);
                    }}
                  >
                    선곡 화면으로
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* SCREEN 3C: DESKTOP 2-COLUMN GAMEPLAY STAGE */}
      {screen === 'play' && !isMobileViewport && (
        <main className="play-stage">
          {/* Left: YouTube BGA + Merged Score/Controls/NiaH Card */}
          <aside style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="play-side-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span className="font-arcade" style={{ fontSize: '0.8rem', color: 'var(--neon-cyan)' }}>
                  OFFICIAL BGA STAGE
                </span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {selectedSong.youtubeId ? `YT: ${selectedSong.youtubeId}` : 'SYNTH MODE'}
                </span>
              </div>

              <YouTubeStage
                key={`${selectedSong.id}-${playSessionKey}-${ytReloadKey}`}
                videoId={selectedSong.youtubeId}
                volume={settings.youtubeVolume}
                expectedDurationSec={selectedSong.expectedDurationSec}
                autoplay={shouldAutoplayYoutube}
                showControls
                onStatusChange={handleYtStatusChange}
                onControllerReady={setYtController}
              />

              {selectedSong.youtubeId && (
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      fontSize: '0.78rem',
                      background:
                        ytStatus === 'ad_suspected' || ytStatus === 'error'
                          ? 'rgba(255, 193, 7, 0.14)'
                          : ytStatus === 'playing'
                            ? 'rgba(61, 245, 255, 0.12)'
                            : 'rgba(61, 245, 255, 0.08)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    {(ytStatus === 'ad_suspected' || ytStatus === 'error') && <AlertTriangle size={15} color="#ffd166" />}
                    <span>{getYtStatusLabel(ytStatus, ytStatusDetail)}</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button
                      type="button"
                      className={`btn-arcade ${ytStatus !== 'playing' ? 'btn-primary' : ''}`}
                      style={{ padding: '8px 10px', fontSize: '0.8rem' }}
                      disabled={ytStatus === 'playing'}
                      onClick={() => {
                        ytController?.play();
                        if (!isPaused) setIsStarted(true);
                      }}
                    >
                      <Play size={14} />
                      영상 재생
                    </button>
                    <button
                      type="button"
                      className="btn-arcade"
                      style={{ padding: '8px 10px', fontSize: '0.8rem' }}
                      onClick={() => {
                        setYtStatus('loading');
                        setYtStatusDetail('영상 다시 불러오는 중...');
                        setYtReloadKey((k) => k + 1);
                      }}
                    >
                      <RotateCcw size={14} />
                      영상 리로드
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Merged Score + Progress | Large NiaH Emoticon */}
            <DesktopPlayHudCard
              songTitle={selectedSong.title}
              songArtist={selectedSong.artist}
              offsetMs={settings.offsetMs}
            />
          </aside>

          {/* Right: 2D Canvas Rhythm Lanes */}
          <section className="lane-container">
            <RhythmCanvas
              key={`canvas-${selectedSong.id}-${playSessionKey}`}
              chart={parsedChart}
              settings={settings}
              isYoutubeMode={Boolean(selectedSong.youtubeId)}
              ytController={ytController}
              ytStatus={ytStatus}
              isPaused={isPaused}
              isStarted={isStarted}
              onHudUpdate={hudStore.set}
              onFinish={handleFinish}
              onTogglePause={handleTogglePause}
              onAdjustOffset={handleAdjustOffset}
            />

            <CanvasHudOverlay />

            {isPaused && (
              <div className="modal-backdrop">
                <div className="glass-panel" style={{ padding: 28, textAlign: 'center', minWidth: 300 }}>
                  <h2 className="font-arcade" style={{ marginTop: 0 }}>PAUSED</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <button
                      className={`btn-arcade ${pauseMenuIdx === 0 ? 'btn-primary' : ''}`}
                      onMouseEnter={() => setPauseMenuIdx(0)}
                      onClick={handleTogglePause}
                    >
                      <Play size={16} /> 계속하기 (Esc)
                    </button>
                    <button
                      className={`btn-arcade ${pauseMenuIdx === 1 ? 'btn-primary' : ''}`}
                      onMouseEnter={() => setPauseMenuIdx(1)}
                      onClick={startPlay}
                    >
                      <RotateCcw size={16} /> 처음부터 다시
                    </button>
                    <button
                      className={`btn-arcade ${pauseMenuIdx === 2 ? 'btn-primary' : ''}`}
                      onMouseEnter={() => setPauseMenuIdx(2)}
                      onClick={() => {
                        ytController?.pause();
                        setIsStarted(false);
                        navigateWithCushion('select', 'RETURNING TO TRACK LIST...', 480);
                      }}
                    >
                      선곡 화면으로
                    </button>
                  </div>
                  <div style={{ marginTop: 12, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    ↑↓ 선택 · Enter 확인 · Esc 재개
                  </div>
                </div>
              </div>
            )}
          </section>
        </main>
      )}

      {/* SCREEN 4: RESULT */}
      {screen === 'result' && lastResult && (
        <main className="result-shell screen-enter">
          <div className="glass-panel result-card">
            {/* Top Banner Header (no logo icon) */}
            <div className="result-banner">
              <div className="result-banner-left">
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <span className="skew-badge" style={{ background: 'rgba(247, 183, 49, 0.2)', color: '#ffd166', padding: '2px 8px', fontSize: '0.7rem' }}>
                      <span>{lastResult.lanes}K</span>
                    </span>
                    <span className="skew-badge" style={{ background: 'var(--neon-cyan-soft)', color: 'var(--neon-cyan)', padding: '2px 8px', fontSize: '0.7rem' }}>
                      <span>{lastResult.difficultyLabel}</span>
                    </span>
                  </div>
                  <h2 style={{ margin: 0, fontSize: '1.3rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {lastResult.songTitle}
                  </h2>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{lastResult.artist}</div>
                </div>
              </div>

              <div className="result-banner-right">
                <div style={{ fontSize: '0.72rem', letterSpacing: '0.14em', color: 'var(--text-muted)', fontWeight: 700 }}>
                  {lastResult.isAllPerfect ? 'ALL PERFECT' : lastResult.isFullCombo ? 'FULL COMBO' : 'STAGE CLEAR'}
                </div>
                <div className="font-arcade result-grade" style={{ margin: 0, lineHeight: 1.05 }}>
                  {lastResult.grade}
                </div>
              </div>
            </div>

            {/* 2-Column Body */}
            <div className="result-body">
              <div className="result-left-col">
                <div className="result-stat-box">
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', letterSpacing: '0.08em' }}>TOTAL SCORE</div>
                  <div className="font-arcade" style={{ fontSize: '2.1rem', fontWeight: 800, marginTop: 4 }}>
                    {lastResult.score.toLocaleString()}
                  </div>
                </div>

                <div className="result-sub-stats">
                  <div className="result-stat-box">
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', letterSpacing: '0.06em' }}>ACCURACY</div>
                    <div className="font-arcade" style={{ fontSize: '1.55rem', fontWeight: 700, marginTop: 4, color: 'var(--neon-cyan)' }}>
                      {lastResult.accuracy.toFixed(2)}%
                    </div>
                    <div className="result-acc-track">
                      <div className="result-acc-fill" style={{ width: `${Math.min(100, Math.max(0, lastResult.accuracy))}%` }} />
                    </div>
                  </div>

                  <div className="result-stat-box">
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', letterSpacing: '0.06em' }}>MAX COMBO</div>
                    <div className="font-arcade" style={{ fontSize: '1.55rem', fontWeight: 700, marginTop: 4, color: 'var(--neon-pink)' }}>
                      {lastResult.maxCombo}
                    </div>
                  </div>
                </div>
              </div>

              <div className="result-stat-box">
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', letterSpacing: '0.08em' }}>JUDGMENT BREAKDOWN</div>
                <div className="result-breakdown-list">
                  <div className="result-breakdown-row tier-PERFECT">
                    <span>PERFECT</span>
                    <span>{lastResult.counts.PERFECT}</span>
                  </div>
                  <div className="result-breakdown-row tier-GREAT">
                    <span>GREAT</span>
                    <span>{lastResult.counts.GREAT}</span>
                  </div>
                  <div className="result-breakdown-row tier-GOOD">
                    <span>GOOD</span>
                    <span>{lastResult.counts.GOOD}</span>
                  </div>
                  <div className="result-breakdown-row tier-MISS">
                    <span>MISS</span>
                    <span>{lastResult.counts.MISS}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom-Right Buttons + Bottom-Left Mascot */}
            <div className="result-footer">
              <button
                className={`btn-arcade ${resultMenuIdx === 0 ? 'btn-primary' : ''}`}
                onMouseEnter={() => setResultMenuIdx(0)}
                onClick={startPlay}
              >
                <RotateCcw size={16} /> 다시 플레이
              </button>
              <button
                className={`btn-arcade ${resultMenuIdx === 1 ? 'btn-primary' : ''}`}
                onMouseEnter={() => setResultMenuIdx(1)}
                onClick={() => navigateWithCushion('select', 'LOADING TRACK LIST...', 420)}
              >
                곡 선택 화면
              </button>
            </div>

            <img
              src={resultEmoticonSrc}
              alt={lastResult.grade}
              className="niah-chibi-img result-mascot-corner"
            />
          </div>
        </main>
      )}

      {/* SERVICE NOTICE MODAL */}
      {bootIntro === 'done' && showNoticeModal && (
        <div className="modal-backdrop" onClick={closeNoticeModal}>
          <div
            className="glass-panel"
            style={{ padding: 30, maxWidth: 580, width: '100%' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 className="font-arcade" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Info size={20} color="#3df5ff" />
                서비스 이용 안내
              </h2>
              <span className="skew-badge" style={{ background: 'var(--neon-pink-soft)', color: '#ff85c0' }}>
                <span>FAN GAME NOTICE</span>
              </span>
            </div>

            <div
              style={{
                padding: '16px 18px',
                borderRadius: 12,
                background: 'rgba(12, 8, 22, 0.78)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                fontSize: '0.88rem',
                lineHeight: 1.72,
                color: 'var(--text-main)',
              }}
            >
              <p style={{ margin: '0 0 10px' }}>
                본 게임 <strong>&lsquo;니아의 비트주머니 (NiaH&apos;s Beat Chest)&rsquo;</strong>는 《이터널 리턴》의
                캐릭터 &lsquo;니아&rsquo;를 모티브로 제작된 <strong>비영리·비공식 2차 창작 팬게임</strong>이며,
                주식회사 님블뉴런의 공식 제작·지원 서비스가 아닙니다.
              </p>
              <p style={{ margin: '0 0 10px', color: 'var(--text-muted)' }}>
                • 게임 내 플레이 가능한 음악은 <strong>유튜브 공식 임베드 플레이어</strong>를 통해 스트리밍 재생되며,
                영상의 저작권 및 광고 수익은 전액 원저작자 및 채널 게시자에게 귀속됩니다.
              </p>
              <p style={{ margin: '0 0 10px', color: 'var(--text-muted)' }}>
                • 원저작권자 또는 영상 게시자의 요청·정책 변경이 있을 경우, 수록된 곡은 사전 안내 없이
                <strong> 언제든지 즉시 사용 중단(제거)</strong>될 수 있습니다.
              </p>
              <p style={{ margin: '0 0 12px', color: 'var(--text-muted)' }}>
                • 본 프로젝트는 개인 팬 프로젝트로서, 개발자의 사정에 따라 <strong>언제든지 서비스가 종료</strong>될 수 있음을
                사전에 안내드립니다.
              </p>
              <div style={{ fontWeight: 800, color: 'var(--neon-pink)', textAlign: 'right', fontSize: '0.95rem' }}>
                이터널리턴 화이팅
              </div>
            </div>

            <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={dontShowNoticeAgain}
                  onChange={(e) => setDontShowNoticeAgain(e.target.checked)}
                />
                다시 보지 않기
              </label>

              <button className="btn-arcade btn-primary" onClick={closeNoticeModal}>
                확인 (Enter)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREDITS & SPECIAL THANKS MODAL */}
      {showCreditsModal && (
        <div className="modal-backdrop" onClick={() => setShowCreditsModal(false)}>
          <div className="glass-panel" style={{ width: 'min(540px, 100%)', padding: 26 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 className="font-arcade" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Award size={20} color="#ffd166" />
                CREDITS
                <br /> &amp; SPECIAL THANKS
              </h2>
              <span className="skew-badge" style={{ background: 'var(--neon-cyan-soft)', color: 'var(--neon-cyan)' }}>
                <span>ACKNOWLEDGEMENTS</span>
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                padding: '16px 18px',
                borderRadius: 12,
                background: 'rgba(12, 8, 22, 0.78)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                fontSize: '0.88rem',
                lineHeight: 1.7,
              }}
            >
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#ffd166', letterSpacing: '0.08em', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Heart size={14} color="#ff3b9a" fill="#ff3b9a" />
                  SPECIAL THANKS
                </div>
                <div style={{ fontWeight: 800, fontSize: '0.98rem', color: 'var(--text-main)' }}>
                  YouTube &lsquo;슝슝좍&rsquo; 채널
                </div>
                <div style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                  본 팬게임 내 《이터널 리턴》 2차 창작 팬영상 및 음원 사용을 흔쾌히 허가해 주신{' '}
                  <strong style={{ color: 'var(--neon-cyan)' }}>슝슝좍</strong>님께 깊은 감사의 말씀을 드립니다.
                </div>
              </div>

              <div style={{ paddingTop: 12, borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--neon-pink)', letterSpacing: '0.08em', marginBottom: 4 }}>
                  ORIGINAL IP &amp; OFFICIAL OST
                </div>
                <div style={{ color: 'var(--text-muted)' }}>
                  《이터널 리턴 (Eternal Return)》 — Nimble Neuron
                  <br />
                  모든 유튜브 영상 및 음원의 저작권은 각 원저작자 및 채널 게시자에게 귀속됩니다.
                </div>
              </div>
            </div>

            <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="btn-arcade btn-primary" onClick={() => setShowCreditsModal(false)}>
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONTACT & COMMENT MODAL (Web3Forms) */}
      {showContactModal && (
        <div className="modal-backdrop" onClick={() => setShowContactModal(false)}>
          <div className="glass-panel" style={{ width: 'min(540px, 100%)', padding: 26 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 className="font-arcade" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <MessageSquare size={20} color="#3df5ff" />
                문의 &amp; 코멘트
              </h2>
              <span className="skew-badge" style={{ background: 'var(--neon-pink-soft)', color: '#ff85c0' }}>
                <span>WEB3FORMS</span>
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
              <button
                type="button"
                className={`btn-arcade ${contactType === 'comment' ? 'btn-primary' : ''}`}
                style={{ padding: '8px 10px', fontSize: '0.84rem' }}
                onClick={() => {
                  synthSfx.playUiClick();
                  setContactType('comment');
                  setContactFeedback(null);
                }}
              >
                코멘트 / 건의사항
              </button>
              <button
                type="button"
                className={`btn-arcade ${contactType === 'inquiry' ? 'btn-primary' : ''}`}
                style={{ padding: '8px 10px', fontSize: '0.84rem' }}
                onClick={() => {
                  synthSfx.playUiClick();
                  setContactType('inquiry');
                  setContactFeedback(null);
                }}
              >
                개발자 문의 메일
              </button>
            </div>

            <form onSubmit={handleContactSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <input
                  type="text"
                  className="input-field"
                  placeholder="닉네임 (선택)"
                  maxLength={40}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
                <input
                  type="email"
                  className="input-field"
                  placeholder={contactType === 'inquiry' ? '회신받을 이메일 (권장)' : '이메일 (선택)'}
                  maxLength={80}
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </div>

              <textarea
                className="input-field"
                rows={5}
                maxLength={1500}
                placeholder={
                  contactType === 'comment'
                    ? '플레이 소감, 곡 요청, 개선 건의사항 등을 자유롭게 남겨주세요.'
                    : '버그 제보, 저작권/영상 관련 문의 등 개발자에게 전달할 내용을 작성해 주세요.'
                }
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                style={{ resize: 'vertical', minHeight: 110, fontFamily: 'inherit' }}
              />

              {contactFeedback && (
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    fontSize: '0.82rem',
                    background: contactFeedback.ok ? 'rgba(61, 245, 255, 0.14)' : 'rgba(255, 77, 109, 0.16)',
                    border: `1px solid ${contactFeedback.ok ? 'rgba(61, 245, 255, 0.45)' : 'rgba(255, 77, 109, 0.45)'}`,
                    color: contactFeedback.ok ? '#cffbff' : '#ffd1dc',
                  }}
                >
                  {contactFeedback.text}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn-arcade" onClick={() => setShowContactModal(false)}>
                  닫기
                </button>
                <button type="submit" className="btn-arcade btn-primary" disabled={contactSubmitting}>
                  <Send size={15} />
                  {contactSubmitting ? '전송 중...' : contactType === 'comment' ? '코멘트 보내기' : '문의 메일 발송'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {showSettingsModal && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setListeningLane(null);
            setShowSettingsModal(false);
          }}
        >
          <div
            className="glass-panel"
            style={{ padding: 32, maxWidth: 580, width: '100%' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <h2 className="font-arcade" style={{ margin: 0 }}>게임 설정</h2>
              <span className="skew-badge" style={{ background: 'var(--neon-cyan-soft)', color: 'var(--neon-cyan)' }}>
                <span>NIAH SYSTEM</span>
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label style={{ fontSize: '0.88rem' }}>
                노트 스크롤 속도: <strong style={{ color: 'var(--neon-cyan)' }}>{settings.scrollSpeed.toFixed(1)}x</strong>
                <input
                  type="range"
                  className="niah-slider"
                  min={1.0}
                  max={9.0}
                  step={0.05}
                  value={settings.scrollSpeed}
                  style={sliderPctStyle(settings.scrollSpeed, 1.0, 9.0)}
                  onChange={(e) => setSettings({ ...settings, scrollSpeed: Number(e.target.value) })}
                />
              </label>

              <label style={{ fontSize: '0.88rem' }}>
                싱크 오프셋: <strong style={{ color: 'var(--neon-cyan)' }}>{settings.offsetMs}ms</strong>
                <input
                  type="range"
                  className="niah-slider"
                  min={-300}
                  max={300}
                  step={5}
                  value={settings.offsetMs}
                  style={sliderPctStyle(settings.offsetMs, -300, 300)}
                  onChange={(e) => setSettings({ ...settings, offsetMs: Number(e.target.value) })}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <label style={{ fontSize: '0.88rem' }}>
                  효과음 / 신스 볼륨: <strong>{Math.round(settings.sfxVolume * 100)}%</strong>
                  <input
                    type="range"
                    className="niah-slider"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.sfxVolume}
                    style={sliderPctStyle(settings.sfxVolume, 0, 1)}
                    onChange={(e) => setSettings({ ...settings, sfxVolume: Number(e.target.value) })}
                  />
                </label>

                <label style={{ fontSize: '0.88rem' }}>
                  유튜브 볼륨: <strong>{settings.youtubeVolume}%</strong>
                  <input
                    type="range"
                    className="niah-slider"
                    min={0}
                    max={100}
                    step={5}
                    value={settings.youtubeVolume}
                    style={sliderPctStyle(settings.youtubeVolume, 0, 100)}
                    onChange={(e) => setSettings({ ...settings, youtubeVolume: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div
                  className="niah-toggle-row"
                  onClick={() => setSettings({ ...settings, showBeatLines: !settings.showBeatLines })}
                >
                  <span>박자선 표시</span>
                  <div className={`niah-toggle-pill ${settings.showBeatLines ? 'on' : ''}`}>
                    <div className="niah-toggle-knob" />
                  </div>
                </div>
                <div
                  className="niah-toggle-row"
                  onClick={() => setSettings({ ...settings, gameWorldFx: !settings.gameWorldFx })}
                >
                  <span>GAME WORLD 연출</span>
                  <div className={`niah-toggle-pill ${settings.gameWorldFx ? 'on' : ''}`}>
                    <div className="niah-toggle-knob" />
                  </div>
                </div>
              </div>

              {/* Interactive Key Binding Config */}
              <div style={{ paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: '0.88rem', fontWeight: 700 }}>키 설정 (슬롯 클릭 후 원하는 키 입력)</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {KEY_MODES.map((mode) => {
                      const isDisabled = mode !== 4;
                      return (
                        <button
                          key={mode}
                          type="button"
                          disabled={isDisabled}
                          title={isDisabled ? '현재 4키만 지원됩니다' : undefined}
                          className={`btn-arcade ${editingKeyMode === mode ? 'btn-primary' : ''}`}
                          style={{
                            padding: '4px 10px',
                            fontSize: '0.78rem',
                            borderRadius: 8,
                            ...(isDisabled ? { opacity: 0.35, cursor: 'not-allowed', filter: 'grayscale(0.7)' } : {}),
                          }}
                          onClick={() => {
                            if (isDisabled) return;
                            setListeningLane(null);
                            setEditingKeyMode(mode);
                          }}
                        >
                          {mode}K
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="key-bind-grid">
                  {settings.keyBindings[editingKeyMode].map((keyVal, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`key-bind-slot ${listeningLane === idx ? 'listening' : ''}`}
                      onClick={() => setListeningLane(idx)}
                    >
                      <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginBottom: 2 }}>
                        L{idx + 1}
                      </div>
                      {listeningLane === idx ? 'PRESS...' : keyVal === ' ' ? 'SPACE' : keyVal.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ marginTop: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                type="button"
                className="btn-arcade"
                style={{ padding: '10px 14px', fontSize: '0.82rem' }}
                onClick={() => {
                  setListeningLane(null);
                  setSettings({
                    ...settings,
                    keyBindings: DEFAULT_SETTINGS.keyBindings,
                  });
                }}
              >
                키 기본값 복원
              </button>
              <button
                className="btn-arcade btn-primary"
                onClick={() => {
                  setListeningLane(null);
                  setShowSettingsModal(false);
                }}
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED GAME BOOT INTRO LANDING SCREEN */}
      {bootIntro !== 'done' && (
        <div
          className="boot-intro-overlay"
          onClick={enterFromIntro}
          role="button"
          tabIndex={0}
          aria-label="아무 키나 눌러 시작"
          style={{ cursor: bootIntro === 'ready' ? 'pointer' : 'default' }}
        >
          <div className="skew-badge" style={{ background: 'var(--neon-cyan-soft)', color: 'var(--neon-cyan)' }}>
            <span>ETERNAL RETURN FAN PROJECT</span>
          </div>
          <div className="boot-intro-logo">
            <span className="line-top">NIAH&apos;S</span>
            <span className="line-mid">BEAT</span>
            <span className="line-bot">CHEST</span>
          </div>
          <div className="boot-intro-flare" />
          <div style={{ fontSize: '0.92rem', color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
            니아의 비트주머니 · NON-COMMERCIAL FAN GAME
          </div>
          {bootIntro === 'loading' ? (
            <div className="boot-loading-gauge-track" aria-label="로딩 중">
              <div className="boot-loading-gauge-fill" />
            </div>
          ) : (
            <div className="press-any-key-prompt">PRESS ANY KEY</div>
          )}
        </div>
      )}

      {loadingCushion.active && (
        <div className={`loading-cushion-overlay phase-${loadingCushion.phase}`} aria-live="polite">
          <div className="cushion-bg-slant" aria-hidden="true" />
          <div className="cushion-slashes left" aria-hidden="true">
            <span className="c-slash s1" />
            <span className="c-slash s2" />
            <span className="c-slash s3" />
            <span className="c-slash s4" />
          </div>
          <div className="cushion-slashes right" aria-hidden="true">
            <span className="c-slash s1" />
            <span className="c-slash s2" />
            <span className="c-slash s3" />
            <span className="c-slash s4" />
          </div>
          <div className="cushion-content">
            <div className="skew-badge" style={{ background: 'var(--neon-cyan-soft)', color: 'var(--neon-cyan)' }}>
              <span>ETERNAL RETURN FAN PROJECT</span>
            </div>
            <div className="boot-intro-logo">
              <span className="line-top">NIAH&apos;S</span>
              <span className="line-mid">BEAT</span>
              <span className="line-bot">CHEST</span>
            </div>
            <div style={{ fontSize: '0.92rem', color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
              니아의 비트주머니 · NON-COMMERCIAL FAN GAME
            </div>
          </div>
        </div>
      )}

      {screen !== 'play' && !(isMobileViewport && (screen === 'select' || screen === 'result')) && (
        <footer className="footer-disclaimer">
          본 프로젝트는 《이터널 리턴》 캐릭터 &lsquo;니아&rsquo;를 모티브로 제작된 비공식·비영리 2차 창작 팬게임입니다.
          원본 게임 리소스를 포함하지 않으며, 모든 유튜브 영상의 저작권 및 수익은 원저작자에게 귀속됩니다.
        </footer>
      )}
    </div>
  );
}
