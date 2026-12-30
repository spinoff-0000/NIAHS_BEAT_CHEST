import { memo, useEffect, useId, useRef } from 'react';

export interface YouTubePlayerController {
  play: () => void;
  pause: () => void;
  mute: () => void;
  unMute: () => void;
  loadVideo: (videoId: string) => void;
  seekTo: (sec: number) => void;
  setVolume: (vol: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
}

export type YouTubePlayStatus =
  | 'idle'
  | 'loading'
  | 'ad_suspected'
  | 'playing'
  | 'paused'
  | 'buffering'
  | 'ended'
  | 'error';

interface YouTubeStageProps {
  videoId: string;
  volume: number;
  expectedDurationSec?: number;
  autoplay?: boolean;
  loop?: boolean;
  startMuted?: boolean;
  showControls?: boolean;
  onStatusChange: (status: YouTubePlayStatus, detail?: string) => void;
  onControllerReady: (controller: YouTubePlayerController | null) => void;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  mute?: () => void;
  loadVideoById?: (videoId: string) => void;
  cueVideoById?: (videoId: string) => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  unMute: () => void;
  unloadModule?: (module: string) => void;
  setOption?: (module: string, option: string, value: unknown) => void;
  setPlaybackQuality?: (suggestedQuality: string) => void;
  setSize?: (width: number, height: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

function forceQuality360p(target: YTPlayerInstance) {
  try {
    target.setPlaybackQuality?.('medium');
  } catch {
    // Ignore if quality API is unavailable
  }
}

function disableCaptions(target: YTPlayerInstance) {
  try {
    target.setOption?.('captions', 'track', {});
    target.setOption?.('cc', 'track', {});
    target.unloadModule?.('captions');
    target.unloadModule?.('cc');
  } catch {
    // Ignore if captions module is not yet loaded
  }
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        options: {
          videoId?: string;
          width?: string | number;
          height?: string | number;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
            onPlaybackQualityChange?: (e: { data: string; target: YTPlayerInstance }) => void;
            onApiChange?: (e: { target: YTPlayerInstance }) => void;
            onError?: (e: { data: number }) => void;
          };
        },
      ) => YTPlayerInstance;
      PlayerState?: {
        UNSTARTED: number;
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (window.YT?.Player) {
    return Promise.resolve();
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }
  ytApiPromise = new Promise((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      resolve();
    };
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }
  });
  return ytApiPromise;
}

function mapYtErrorCode(code: number): string {
  switch (code) {
    case 2:
      return '잘못된 유튜브 영상 ID입니다.';
    case 5:
      return 'HTML5 플레이어 오류가 발생했습니다.';
    case 100:
      return '영상을 찾을 수 없거나 비공개 상태입니다.';
    case 101:
    case 150:
      return '저작권자가 외부 사이트 임베드(퍼가기)를 차단한 영상입니다.';
    default:
      return `유튜브 재생 오류 (코드: ${code})`;
  }
}

export const YouTubeStage = memo(function YouTubeStage({
  videoId,
  volume,
  expectedDurationSec,
  autoplay = false,
  loop = false,
  startMuted = false,
  showControls = false,
  onStatusChange,
  onControllerReady,
}: YouTubeStageProps) {
  const playerDomId = useId().replace(/:/g, '_');
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const initialVideoIdRef = useRef(videoId);
  const activeVideoIdRef = useRef(videoId);
  const playerReadyRef = useRef(false);
  const iframeLoadedRef = useRef(false);
  const onIframeLoadRef = useRef<(() => void) | null>(null);
  const lastKnownTimeRef = useRef(0);
  const lastKnownDurRef = useRef(0);
  const mutedRef = useRef(startMuted);
  const volumeRef = useRef(volume);
  const adHintRef = useRef(false);
  const statusCbRef = useRef(onStatusChange);
  const ctrlCbRef = useRef(onControllerReady);
  const expectedDurRef = useRef(expectedDurationSec);
  const loopRef = useRef(loop);
  const autoplayRef = useRef(autoplay);

  statusCbRef.current = onStatusChange;
  ctrlCbRef.current = onControllerReady;
  expectedDurRef.current = expectedDurationSec;
  loopRef.current = loop;
  autoplayRef.current = autoplay;
  volumeRef.current = volume;

  useEffect(() => {
    const initialId = initialVideoIdRef.current;
    if (!initialId) {
      ctrlCbRef.current(null);
      statusCbRef.current('idle');
      return;
    }

    let cancelled = false;
    let apiReady = false;
    let initialized = false;
    statusCbRef.current('loading');

    const sendCommand = (func: string, args: unknown[] = []) => {
      try {
        iframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func, args }),
          '*',
        );
      } catch {
        // Ignore postMessage errors
      }
    };

    const ensureFallbackController = () => {
      if (playerReadyRef.current) return;
      ctrlCbRef.current({
        play: () => sendCommand('playVideo'),
        pause: () => sendCommand('pauseVideo'),
        mute: () => {
          mutedRef.current = true;
          sendCommand('mute');
        },
        unMute: () => {
          mutedRef.current = false;
          sendCommand('unMute');
          sendCommand('setVolume', [volumeRef.current]);
        },
        loadVideo: (nextId: string) => {
          if (!nextId) return;
          activeVideoIdRef.current = nextId;
          adHintRef.current = false;
          if (autoplayRef.current) {
            sendCommand('loadVideoById', [nextId]);
          } else {
            sendCommand('cueVideoById', [nextId]);
          }
        },
        seekTo: (sec: number) => sendCommand('seekTo', [sec, true]),
        setVolume: (vol: number) => sendCommand('setVolume', [vol]),
        getCurrentTime: () => lastKnownTimeRef.current,
        getDuration: () => lastKnownDurRef.current,
      });
    };

    const handleStateUpdate = (stateCode: number, dur: number) => {
      const exp = expectedDurRef.current;
      if (stateCode === 1) {
        const durationMismatch = Boolean(exp && exp > 35 && dur > 0 && Math.abs(dur - exp) > 8 && dur <= 45);
        if (adHintRef.current || durationMismatch) {
          statusCbRef.current('ad_suspected', '광고 재생 중입니다. 광고 종료 후 본 영상으로 전환됩니다.');
        } else {
          ensureFallbackController();
          statusCbRef.current('playing');
        }
      } else if (stateCode === 2) {
        statusCbRef.current('paused');
      } else if (stateCode === 3) {
        statusCbRef.current('buffering');
      } else if (stateCode === 0) {
        if (adHintRef.current) {
          adHintRef.current = false;
          statusCbRef.current('buffering');
        } else if (loopRef.current) {
          if (playerRef.current) {
            playerRef.current.seekTo(0, true);
            playerRef.current.playVideo();
          } else {
            sendCommand('seekTo', [0, true]);
            sendCommand('playVideo');
          }
        } else {
          statusCbRef.current('ended');
        }
      }
    };

    const handleMessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return;
      if (!event.origin.includes('youtube.com')) return;
      if (iframeRef.current?.contentWindow && event.source !== iframeRef.current.contentWindow) return;
      try {
        const parsed = JSON.parse(event.data) as {
          event?: string;
          info?: {
            isAdPlaying?: boolean;
            playerState?: number;
            currentTime?: number;
            duration?: number;
          } | number;
        };
        if (parsed.event === 'infoDelivery' && parsed.info && typeof parsed.info === 'object') {
          if (typeof parsed.info.currentTime === 'number') {
            lastKnownTimeRef.current = parsed.info.currentTime;
          }
          if (typeof parsed.info.duration === 'number') {
            lastKnownDurRef.current = parsed.info.duration;
          }
          if (typeof parsed.info.isAdPlaying === 'boolean') {
            const prev = adHintRef.current;
            adHintRef.current = parsed.info.isAdPlaying;
            if (parsed.info.isAdPlaying && !prev) {
              statusCbRef.current('ad_suspected', '유튜브 광고 재생이 감지되었습니다.');
            }
          }
          if (typeof parsed.info.playerState === 'number') {
            handleStateUpdate(parsed.info.playerState, lastKnownDurRef.current);
          }
        } else if (parsed.event === 'onStateChange' && typeof parsed.info === 'number') {
          handleStateUpdate(parsed.info, lastKnownDurRef.current);
        }
      } catch {
        // Ignore non-JSON iframe messages
      }
    };

    window.addEventListener('message', handleMessage);

    const tryInitPlayer = () => {
      if (cancelled || initialized || !apiReady || !iframeLoadedRef.current || !iframeRef.current || !window.YT?.Player) {
        return;
      }
      initialized = true;

      try {
        iframeRef.current.contentWindow?.postMessage(
          JSON.stringify({ event: 'listening', id: `yt-player-${playerDomId}`, channel: 'widget' }),
          '*',
        );
      } catch {
        // Ignore handshake errors
      }

      // Attach YT.Player only after both API script and React-managed <iframe> have loaded
      const player = new window.YT.Player(iframeRef.current, {
        events: {
          onReady: (e) => {
            if (cancelled) return;
            playerRef.current = e.target;
            playerReadyRef.current = true;
            if (mutedRef.current) {
              e.target.mute?.();
            } else {
              e.target.unMute();
              e.target.setVolume(volumeRef.current);
            }
            forceQuality360p(e.target);
            disableCaptions(e.target);
            if (activeVideoIdRef.current && activeVideoIdRef.current !== initialVideoIdRef.current) {
              if (autoplayRef.current) {
                e.target.loadVideoById?.(activeVideoIdRef.current);
              } else {
                e.target.cueVideoById?.(activeVideoIdRef.current);
              }
            } else if (autoplayRef.current) {
              e.target.playVideo();
            }
            ctrlCbRef.current({
              play: () => {
                if (mutedRef.current) {
                  e.target.mute?.();
                } else {
                  e.target.unMute();
                  e.target.setVolume(volumeRef.current);
                }
                e.target.playVideo();
              },
              pause: () => e.target.pauseVideo(),
              mute: () => {
                mutedRef.current = true;
                e.target.mute?.();
              },
              unMute: () => {
                mutedRef.current = false;
                e.target.unMute();
                e.target.setVolume(volumeRef.current);
              },
              loadVideo: (nextId: string) => {
                if (!nextId) return;
                activeVideoIdRef.current = nextId;
                adHintRef.current = false;
                if (mutedRef.current) {
                  e.target.mute?.();
                } else {
                  e.target.unMute();
                  e.target.setVolume(volumeRef.current);
                }
                if (autoplayRef.current) {
                  e.target.loadVideoById?.(nextId);
                  e.target.playVideo();
                } else {
                  e.target.cueVideoById?.(nextId);
                }
              },
              seekTo: (sec: number) => e.target.seekTo(sec, true),
              setVolume: (vol: number) => e.target.setVolume(vol),
              getCurrentTime: () => e.target.getCurrentTime() || lastKnownTimeRef.current || 0,
              getDuration: () => e.target.getDuration() || lastKnownDurRef.current || 0,
            });
            statusCbRef.current('loading');
          },
          onApiChange: (e) => {
            if (cancelled) return;
            forceQuality360p(e.target);
            disableCaptions(e.target);
          },
          onPlaybackQualityChange: (e) => {
            if (cancelled) return;
            if (e.data !== 'medium') {
              forceQuality360p(e.target);
            }
          },
          onStateChange: (e) => {
            if (cancelled) return;
            const dur = e.target.getDuration() || lastKnownDurRef.current || 0;
            if (e.data === window.YT?.PlayerState?.PLAYING) {
              forceQuality360p(e.target);
              disableCaptions(e.target);
              window.setTimeout(() => {
                if (!cancelled) disableCaptions(e.target);
              }, 600);
            }
            handleStateUpdate(e.data, dur);
          },
          onError: (e) => {
            if (cancelled) return;
            statusCbRef.current('error', mapYtErrorCode(e.data));
          },
        },
      });

      playerRef.current = player;
    };

    onIframeLoadRef.current = tryInitPlayer;

    void loadYouTubeIframeApi().then(() => {
      if (cancelled) return;
      apiReady = true;
      tryInitPlayer();
    });

    return () => {
      cancelled = true;
      onIframeLoadRef.current = null;
      window.removeEventListener('message', handleMessage);
      ctrlCbRef.current(null);
      playerReadyRef.current = false;
      // Do not call player.destroy() on React-owned <iframe> (prevents StrictMode DOM detachment)
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!videoId || activeVideoIdRef.current === videoId) return;
    activeVideoIdRef.current = videoId;
    adHintRef.current = false;
    if (!playerReadyRef.current || !playerRef.current) return;
    statusCbRef.current('loading');
    if (mutedRef.current) {
      playerRef.current.mute?.();
    } else {
      playerRef.current.unMute();
      playerRef.current.setVolume(volumeRef.current);
    }
    if (autoplay) {
      playerRef.current.loadVideoById?.(videoId);
      playerRef.current.playVideo();
    } else {
      playerRef.current.cueVideoById?.(videoId);
    }
  }, [videoId, autoplay, volume]);

  useEffect(() => {
    playerRef.current?.setVolume(volume);
  }, [volume]);

  const initialId = initialVideoIdRef.current;
  const embedParams = new URLSearchParams({
    enablejsapi: '1',
    autoplay: autoplay ? '1' : '0',
    mute: startMuted ? '1' : '0',
    controls: showControls ? '1' : '0',
    cc_load_policy: '0',
    disablekb: '1',
    fs: '0',
    iv_load_policy: '3',
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    vq: 'medium',
    origin: typeof window !== 'undefined' ? window.location.origin : '',
  });
  if (loop && initialId) {
    embedParams.set('loop', '1');
    embedParams.set('playlist', initialId);
  }

  return (
    <div className="yt-stage-wrapper" aria-label="YouTube BGA Player">
      {videoId && initialId ? (
        <div className="yt-stage-iframe-host">
          <iframe
            id={`yt-player-${playerDomId}`}
            ref={iframeRef}
            src={`https://www.youtube.com/embed/${initialId}?${embedParams.toString()}`}
            title="YouTube BGA Player"
            onLoad={() => {
              iframeLoadedRef.current = true;
              onIframeLoadRef.current?.();
            }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              border: 0,
              display: 'block',
            }}
          />
        </div>
      ) : (
        <div className="yt-stage-synth-placeholder">
          <div className="synth-badge">OFFLINE SYNTH BGA</div>
          <div className="synth-face">(¿σ.σ)</div>
          <p>내장 Web Audio 신스 트랙 재생 중</p>
          <span>유튜브 URL을 불러오면 공식 플레이어가 여기에 표시됩니다</span>
        </div>
      )}
    </div>
  );
});
