import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  RotateCcw,
  LoaderCircle,
  Radio,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { API_BASE_URL, getSignalStatus, type SignalStatus, type Channel, type StreamType } from '@/lib/tv';
import poster from '@/assets/nature-player.asset.json';

function getBaseApiUrl(apiUrl?: string): string {
  return (apiUrl || API_BASE_URL || '')
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '');
}

function resolveStreamType(channel: Channel): StreamType {
  if (
    channel.streamType === 'MP4' ||
    channel.streamType === 'HLS_DIRECT' ||
    channel.streamType === 'FFMPEG_HLS'
  ) {
    return channel.streamType;
  }

  const clean = ((channel.streamUrl ?? '').split('?')[0] ?? '').toLowerCase();
  if (clean.endsWith('.mp4')) return 'MP4';
  if (clean.endsWith('.m3u8')) return 'HLS_DIRECT';
  return 'FFMPEG_HLS';
}

function resolveStreamSource(
  channelId: string,
  channelStreamUrl: string,
  effectiveType: StreamType,
  apiUrl?: string,
  isFallback = false,
  attempt = 0
): string {
  if (effectiveType === 'MP4' || effectiveType === 'HLS_DIRECT') {
    return channelStreamUrl;
  }

  const base = getBaseApiUrl(apiUrl);
  const encodedId = encodeURIComponent(channelId);
  if (!base) return channelStreamUrl;

  const query = isFallback
    ? `?fallback=true${attempt ? `&t=${attempt}` : ''}`
    : '';
  return `${base}/api/channels/${encodedId}/hls/index.m3u8${query}`;
}

export function VideoPlayer({
  channel,
  demo,
  apiUrl,
  onNext,
  onPrevious,
  onStatus,
}: {
  channel: Channel;
  demo: boolean;
  apiUrl?: string;
  onNext: () => void;
  onPrevious: () => void;
  onStatus: (id: string, status: SignalStatus) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsActiveRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [useFallback, setUseFallback] = useState(false);
  const [playable, setPlayable] = useState(false);
  const [playbackChannelId, setPlaybackChannelId] = useState(channel.id);

  useEffect(() => {
    if (playbackChannelId !== channel.id) return;
    onStatus(channel.id, getSignalStatus(demo, error, loading, playable));
  }, [channel.id, playbackChannelId, demo, error, loading, playable, onStatus]);

  const baseStreamType = resolveStreamType(channel);
  const effectiveStreamType: StreamType = useFallback ? 'FFMPEG_HLS' : baseStreamType;

  const fullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      containerRef.current?.requestFullscreen().catch(() => {});
    }
  };

  const play = () => {
    const video = videoRef.current;
    if (demo) {
      setPlaying((value) => !value);
      return;
    }
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => setError(true));
    } else {
      video.pause();
    }
  };

  useEffect(() => {
    setUseFallback(false);
    setAttempt(0);
  }, [channel.id]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let disposed = false;
    let hlsInstance: import('hls.js').default | null = null;
    let retryTimer: number | null = null;

    const clearRetryTimer = () => {
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
    };

    hlsActiveRef.current = false;
    setError(false);
    setPlayable(false);
    setPlaybackChannelId(channel.id);
    setPlaying(false);
    setLoading(!demo);

    const clearVideo = () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    };

    const connectionTimeout = demo ? null : window.setTimeout(() => {
      if (disposed || video.readyState >= 3) return;
      setError(true);
      setLoading(false);
      hlsInstance?.stopLoad();
    }, 25000);

    const cleanup = () => {
      disposed = true;
      hlsActiveRef.current = false;
      clearRetryTimer();
      if (connectionTimeout !== null) window.clearTimeout(connectionTimeout);
      if (hlsInstance) {
        try {
          hlsInstance.stopLoad();
          hlsInstance.detachMedia();
          hlsInstance.destroy();
        } catch {
          // ignora erros ao destruir em troca rápida de canal
        }
        hlsInstance = null;
      }
      clearVideo();
    };

    if (demo) return cleanup;

    const streamUrl = resolveStreamSource(
      channel.id,
      channel.streamUrl,
      effectiveStreamType,
      apiUrl,
      useFallback,
      attempt
    );
    if (!streamUrl) {
      setError(true);
      setLoading(false);
      return cleanup;
    }

    const triggerFallbackOrError = () => {
      if (disposed) return;
      if (baseStreamType === 'HLS_DIRECT' && !useFallback) {
        setUseFallback(true);
        return;
      }
      setError(true);
      setLoading(false);
    };

    if (effectiveStreamType === 'MP4') {
      video.src = streamUrl;
      video.load();
      video.play().catch(() => setPlaying(false));
      return cleanup;
    }

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = streamUrl;
      video.load();
      video.play().catch(() => setPlaying(false));
      return cleanup;
    }

    import('hls.js')
      .then(({ default: Hls }) => {
        if (disposed) return;
        if (!Hls.isSupported()) {
          setError(true);
          setLoading(false);
          return;
        }

        const hls = new Hls({
          maxBufferLength: 30,
          enableWorker: true,
          fragLoadingMaxRetry: useFallback ? 6 : 3,
          levelLoadingMaxRetry: useFallback ? 6 : 3,
          fragLoadingRetryDelay: 500,
          levelLoadingRetryDelay: 500,
          fragLoadingTimeOut: 15000,
        });

        hlsInstance = hls;
        hlsActiveRef.current = true;

        let recoveredMedia = false;
        let networkRetries = 0;

        hls.loadSource(streamUrl);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (disposed) return;
          networkRetries = 0;
          video.play().catch(() => setPlaying(false));
        });

        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (disposed || !data.fatal) return;

          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recoveredMedia) {
            recoveredMedia = true;
            hls.recoverMediaError();
            return;
          }

          if (
            useFallback &&
            data.type === Hls.ErrorTypes.NETWORK_ERROR &&
            networkRetries < 2
          ) {
            clearRetryTimer();
            networkRetries += 1;
            setLoading(true);
            const retryUrl = streamUrl.includes('?')
              ? `${streamUrl}&r=${networkRetries}`
              : `${streamUrl}?r=${networkRetries}`;
            retryTimer = window.setTimeout(() => {
              if (disposed || hlsInstance !== hls) return;
              try {
                hls.stopLoad();
                hls.loadSource(retryUrl);
                hls.startLoad(-1);
              } catch {
                // ignora se a instância já foi desmontada
              }
            }, 600 * networkRetries);
            return;
          }

          hlsActiveRef.current = false;
          clearRetryTimer();
          try {
            hls.stopLoad();
            hls.detachMedia();
            hls.destroy();
          } catch {
            // ignora erros de limpeza
          }
          if (hlsInstance === hls) {
            hlsInstance = null;
          }
          triggerFallbackOrError();
        });
      })
      .catch(() => {
        if (disposed) return;
        hlsActiveRef.current = false;
        clearRetryTimer();
        triggerFallbackOrError();
      });

    return cleanup;
  }, [
    channel.id,
    channel.streamUrl,
    apiUrl,
    demo,
    attempt,
    effectiveStreamType,
    baseStreamType,
    useFallback,
  ]);

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.muted = muted;
      video.volume = volume;
    }
  }, [muted, volume]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (
        (event.target instanceof HTMLElement &&
          (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName) ||
            event.target.isContentEditable)) ||
        document.querySelector('[role="dialog"]')
      ) {
        return;
      }
      if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        fullscreen();
      }
      if (event.key.toLowerCase() === 'm') {
        event.preventDefault();
        setMuted((value) => !value);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const badgeLabel = demo
    ? 'PRÉVIA'
    : effectiveStreamType === 'MP4'
      ? 'MP4'
      : useFallback
        ? 'HLS FALLBACK'
        : 'HLS';

  return (
    <div ref={containerRef} className="video-player">
      <video
        ref={videoRef}
        poster={demo ? poster.url : undefined}
        playsInline
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onWaiting={() => setLoading(true)}
        onPlaying={() => { setLoading(false); setPlayable(true); setError(false); }}
        onCanPlay={() => { setLoading(false); setPlayable(true); }}
        onError={() => {
          if (demo || hlsActiveRef.current) return;
          if (effectiveStreamType === 'MP4') {
            setError(true);
            setLoading(false);
            return;
          }
          if (baseStreamType === 'HLS_DIRECT' && !useFallback) {
            setUseFallback(true);
          } else {
            setError(true);
            setLoading(false);
          }
        }}
      />
      <div className="video-vignette" />
      <div className="video-top">
        <span className="live-badge">
          <i />
          {demo ? 'DEMONSTRAÇÃO' : error ? 'OFFLINE' : loading || !playable ? 'CONECTANDO...' : 'AO VIVO'}
        </span>
        <span className="quality-badge">{badgeLabel}</span>
      </div>
      {demo && (
        <div className="preview-caption">
          <span>DESCUBRA UM MUNDO EXTRAORDINÁRIO</span>
          <h2>
            O mundo, visto
            <br />
            de outro jeito.
          </h2>
          <p>
            {playing
              ? 'Prévia ilustrativa • conecte sua API para reproduzir'
              : 'Sua próxima descoberta começa aqui.'}
          </p>
        </div>
      )}
      {loading && !error && (
        <div className="player-state">
          <LoaderCircle className="animate-spin" size={32} />
          <span>Testando sinal / Conectando...</span>
        </div>
      )}
      {error && (
        <div className="player-state error-state">
          <Radio size={32} />
          <h3>Não foi possível reproduzir este canal</h3>
          <p>Verifique a conexão ou tente novamente em instantes.</p>
          <button
            className="primary-button"
            onClick={() => {
              setUseFallback(false);
              setAttempt((value) => value + 1);
            }}
          >
            <RotateCcw size={16} />
            Tentar novamente
          </button>
        </div>
      )}
      {demo && !playing && (
        <button className="central-play" aria-label="Iniciar prévia" onClick={play}>
          <Play size={29} fill="currentColor" />
        </button>
      )}
      <div className="player-controls">
        <div className="live-progress" />
        <div className="controls-row">
          <button
            className="icon-button"
            aria-label={playing ? 'Pausar' : 'Reproduzir'}
            onClick={play}
          >
            {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
          </button>
          <button
            className="icon-button"
            aria-label={muted ? 'Ativar som' : 'Mutar'}
            onClick={() => setMuted((value) => !value)}
          >
            {muted || volume === 0 ? <VolumeX size={21} /> : <Volume2 size={21} />}
          </button>
          <input
            type="range"
            aria-label="Volume"
            min="0"
            max="1"
            step="0.05"
            value={muted ? 0 : volume}
            onChange={(event) => {
              setVolume(Number(event.target.value));
              setMuted(false);
            }}
          />
          <span className="control-live">
            <i />
            {demo ? 'PRÉVIA' : error ? 'OFFLINE' : loading || !playable ? 'CONECTANDO' : 'AO VIVO'}
          </span>
          <div className="controls-spacer" />
          <button className="icon-button" aria-label="Recarregar stream" onClick={() => { setUseFallback(false); setAttempt(value => value + 1); }}><RotateCcw size={18} /></button>
          <button className="icon-button" aria-label="Canal anterior" onClick={onPrevious}><ChevronLeft size={22} /></button>
          <button className="next-channel icon-button" aria-label="Próximo canal" onClick={onNext}>
            <ChevronRight size={22} />
          </button>
          <button className="icon-button" aria-label="Tela cheia" onClick={fullscreen}>
            <Maximize size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
