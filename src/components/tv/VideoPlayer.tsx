import { useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize, RotateCcw, LoaderCircle, Radio, ChevronRight } from 'lucide-react';
import type { Channel } from '@/lib/tv';
import poster from '@/assets/nature-player.asset.json';
export function VideoPlayer({ channel, demo, onNext }: { channel: Channel; demo: boolean; onNext: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const fullscreen = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else containerRef.current?.requestFullscreen().catch(() => {}); };
  const play = () => { const video = videoRef.current; if (demo) { setPlaying(value => !value); return; } if (!video) return; if (video.paused) video.play().catch(() => setError(true)); else video.pause(); };
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let disposed = false;
    let cleanup = () => {};
    setError(false); setPlaying(false); setLoading(!demo);
    if (demo) return;
    if (!channel.streamUrl) { setError(true); setLoading(false); return; }
    if (video.canPlayType('application/vnd.apple.mpegurl')) { video.src = channel.streamUrl; video.load(); }
    else {
      import('hls.js').then(({ default: Hls }) => {
        if (disposed) return;
        if (!Hls.isSupported()) { setError(true); setLoading(false); return; }
        const hls = new Hls({ maxBufferLength: 30 });
        cleanup = () => hls.destroy();
        hls.loadSource(channel.streamUrl); hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => { setLoading(false); video.play().catch(() => setPlaying(false)); });
        hls.on(Hls.Events.ERROR, (_event, data) => { if (data.fatal) { setError(true); setLoading(false); hls.destroy(); } });
      }).catch(() => { setError(true); setLoading(false); });
    }
    return () => { disposed = true; cleanup(); video.removeAttribute('src'); video.load(); };
  }, [channel.id, channel.streamUrl, demo, attempt]);
  useEffect(() => { const video = videoRef.current; if (video) { video.muted = muted; video.volume = volume; } }, [muted, volume]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName) || event.target.isContentEditable) || document.querySelector('[role="dialog"]')) return;
      if (event.key.toLowerCase() === 'f') { event.preventDefault(); fullscreen(); }
      if (event.key.toLowerCase() === 'm') { event.preventDefault(); setMuted(value => !value); }
    };
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler);
  }, []);
  return <div ref={containerRef} className="video-player">
    <video ref={videoRef} poster={demo ? poster.url : undefined} playsInline onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onWaiting={() => setLoading(true)} onPlaying={() => setLoading(false)} onCanPlay={() => setLoading(false)} onError={() => { if (!demo) { setError(true); setLoading(false); } }} />
    <div className="video-vignette"/><div className="video-top"><span className="live-badge"><i/>{demo ? 'DEMONSTRAÇÃO' : 'AO VIVO'}</span><span className="quality-badge">{demo ? 'PRÉVIA' : 'HLS'}</span></div>
    {demo && <div className="preview-caption"><span>DESCUBRA UM MUNDO EXTRAORDINÁRIO</span><h2>O mundo, visto<br/>de outro jeito.</h2><p>{playing ? 'Prévia ilustrativa • conecte sua API para reproduzir' : 'Sua próxima descoberta começa aqui.'}</p></div>}
    {loading && !error && <div className="player-state"><LoaderCircle className="animate-spin" size={32}/><span>Carregando transmissão...</span></div>}
    {error && <div className="player-state error-state"><Radio size={32}/><h3>Não foi possível reproduzir este canal</h3><p>Verifique a conexão ou tente novamente em instantes.</p><button className="primary-button" onClick={() => setAttempt(value => value + 1)}><RotateCcw size={16}/>Tentar novamente</button></div>}
    {demo && !playing && <button className="central-play" aria-label="Iniciar prévia" onClick={play}><Play size={29} fill="currentColor"/></button>}
    <div className="player-controls"><div className="live-progress"/><div className="controls-row"><button className="icon-button" aria-label={playing ? 'Pausar' : 'Reproduzir'} onClick={play}>{playing ? <Pause size={22} fill="currentColor"/> : <Play size={22} fill="currentColor"/>}</button><button className="icon-button" aria-label={muted ? 'Ativar som' : 'Mutar'} onClick={() => setMuted(value => !value)}>{muted || volume === 0 ? <VolumeX size={21}/> : <Volume2 size={21}/>}</button><input type="range" aria-label="Volume" min="0" max="1" step="0.05" value={muted ? 0 : volume} onChange={event => { setVolume(Number(event.target.value)); setMuted(false); }}/><span className="control-live"><i/>{demo ? 'PRÉVIA' : 'AO VIVO'}</span><div className="controls-spacer"/><button className="next-channel icon-button" aria-label="Próximo canal" onClick={onNext}><ChevronRight size={22}/></button><button className="icon-button" aria-label="Tela cheia" onClick={fullscreen}><Maximize size={20}/></button></div></div>
  </div>;
}
