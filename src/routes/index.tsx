import { useChannels } from '@/hooks/useChannels';
import { createFileRoute } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Star,
  ChevronRight,
  Radio,
  Info,
  RefreshCw,
  ArrowRight,
  Keyboard,
} from 'lucide-react';
import { Sidebar } from '@/components/tv/Sidebar';
import { Header } from '@/components/tv/Header';
import { VideoPlayer } from '@/components/tv/VideoPlayer';
import { ChannelLogo } from '@/components/tv/ChannelCard';
import { ChannelGuide } from '@/components/tv/ChannelGuide';
import { Settings, Shortcuts } from '@/components/tv/Settings';
import { useTV } from '@/hooks/use-tv';
import { filterChannels, groupChannels, nextChannel, SIGNAL_LABELS, type SignalStatus, type Channel as TvChannel } from '@/lib/tv';


export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { q?: string; category?: string } => ({
    ...(typeof search['q'] === 'string' ? { q: search['q'] } : {}),
    ...(typeof search['category'] === 'string' ? { category: search['category'] } : {}),
  }),
  head: () => ({
    meta: [
      { title: 'Onda TV — Sua TV, do seu jeito' },
      {
        name: 'description',
        content: 'Explore seus canais, acompanhe a programação e dê o play. Player de TV com favoritos e conexão à sua API.',
      },
      { property: 'og:title', content: 'Onda TV — Sua TV, do seu jeito' },
      { property: 'og:description', content: 'Seus canais e sua programação em um único lugar.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  component: Index,
});

function time(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}



function Index() {


  const tv = useTV();
  const api = useChannels();

const baseApiUrl = (tv.apiUrl || 'http://localhost:8080')
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');
  
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const category = search.category ?? 'Todos';
  const query = search.q ?? '';

  const [menu, setMenu] = useState(false);
  const [settings, setSettings] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const [signals, setSignals] = useState<Record<string, SignalStatus>>({});
  const onSignal = useCallback((id: string, status: SignalStatus) => { setSignals(previous => previous[id] === status ? previous : { ...previous, [id]: status }); }, []);
  const [apiCurrentId, setApiCurrentId] = useState<string | null>(null);

  const hasApiChannels = api.channels.length > 0;

  

  const apiChannelsAsTv = useMemo<TvChannel[]>(
    () =>
      api.channels.map((ch) => ({
        id: String(ch.id),
        name: ch.name,
        category: ch.category,
        logo: ch.logo ?? '',
        streamUrl: `${baseApiUrl}/api/channels/${ch.id}/stream`,
      })),
    [api.channels, baseApiUrl],
  );

  const apiFavorites = useMemo(
    () => api.channels.filter((ch) => ch.favorite).map((ch) => String(ch.id)),
    [api.channels],
  );

  const sourceChannels = hasApiChannels ? apiChannelsAsTv : tv.channels;
  const sourceFavorites = hasApiChannels ? apiFavorites : tv.favorites;
  const orderedChannels = groupChannels(sourceChannels).flatMap(group => group.channels);
  const filteredList = filterChannels(orderedChannels, category, query, sourceFavorites);

  const currentChannel = (hasApiChannels ? apiChannelsAsTv.find(ch => ch.id === apiCurrentId) ?? apiChannelsAsTv[0] : undefined) ?? tv.current;
  const selectTV = tv.select;
  const demoTV = tv.demo;

  const selectChannel = useCallback((channel: TvChannel) => {
    if (channel.id === currentChannel.id) return;
    if (hasApiChannels || !demoTV) onSignal(channel.id, 'loading');
    if (hasApiChannels) {
      setApiCurrentId(channel.id);
    } else {
      selectTV(channel);
    }
  }, [currentChannel.id, hasApiChannels, selectTV, demoTV, onSignal]);

  const toggleFavorite = (id: string) => {
    if (hasApiChannels) {
      void api.toggleFavorite(Number(id));
    } else {
      tv.favorite(id);
    }
  };

  const change = useCallback((direction: number) => {
    const pool = filteredList.length > 0 ? filteredList : sourceChannels;
    const next = nextChannel(pool, currentChannel.id, direction);
    if (next) selectChannel(next);
  }, [filteredList, sourceChannels, currentChannel.id, selectChannel]);

  const setCategory = (value: string) => {
    void navigate({
      to: '/',
      search: (previous) => ({
        ...(previous.q ? { q: previous.q } : {}),
        ...(value !== 'Todos' ? { category: value } : {}),
      }),
      replace: true,
    });
  };

  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (
        (event.target instanceof HTMLElement &&
          (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName) ||
            event.target.isContentEditable)) ||
        document.querySelector('[role="dialog"]')
      ) {
        return;
      }
      if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        change(['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1);
      }
      if (event.key === '/') {
        event.preventDefault();
        document.querySelector<HTMLInputElement>('input[aria-label="Buscar canais"]')?.focus();
      }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [change]);

  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  const isDemoMode = !hasApiChannels && tv.demo;
  const currentProgram = isDemoMode
    ? tv.programs[0]
    : tv.programs.find(
        (program) =>
          new Date(program.start).getTime() <= now && new Date(program.end).getTime() > now,
      );
  const upcoming = isDemoMode
    ? tv.programs[1]
    : tv.programs.find((program) => new Date(program.start).getTime() > now);
  const progress = currentProgram
    ? Math.max(
        0,
        Math.min(
          100,
          ((now - new Date(currentProgram.start).getTime()) /
            (new Date(currentProgram.end).getTime() - new Date(currentProgram.start).getTime())) *
            100,
        ),
      )
    : 0;

  return (
    <div className="tv-app">
      <Sidebar
        category={category}
        onCategory={setCategory}
        channels={sourceChannels}
        favorites={sourceFavorites}
        open={menu}
        onClose={() => setMenu(false)}
        onSettings={() => setSettings(true)}
        onShortcuts={() => setShortcuts(true)}
        demo={isDemoMode}
      />
      <div className="main-shell">
        <Header onSettings={() => setSettings(true)} onMenu={() => setMenu(true)} />
        <main className="tv-workspace">
          <div className="watch-column">
          <div className="workspace-title"><div><div className="eyebrow">SUA TV, DO SEU JEITO</div><h1>Agora na sua tela</h1></div><span className="available-badge"><Radio size={14} />{sourceChannels.length} canais</span></div>
          {sourceChannels.length > 0 && (
            <>
              <VideoPlayer channel={currentChannel} apiUrl={tv.apiUrl} demo={isDemoMode} onNext={() => change(1)} onPrevious={() => change(-1)} onStatus={onSignal} />
              <section className="now-playing" aria-label="Canal atual">
                <div className="current-channel">
                  <ChannelLogo key={currentChannel.id} channel={currentChannel} small />
                  <div>
                    <h2>
                      {currentChannel.name}
                      <span className="category-tag">{currentChannel.category}</span>
                    </h2>
                    <span className={`current-signal ${signals[currentChannel.id] ?? 'idle'}`}>{isDemoMode ? 'Prévia ilustrativa' : SIGNAL_LABELS[signals[currentChannel.id] ?? 'loading']}</span>
                    <p>
                      {tv.epgLoading
                        ? 'Carregando programação...'
                        : currentProgram?.title ?? 'Programação não disponível'}
                      {isDemoMode && <span className="sample-label"> • Exemplo</span>}
                    </p>
                  </div>
                </div>
                <button
                  className={`current-favorite ${
                    sourceFavorites.includes(currentChannel.id) ? 'is-favorite' : ''
                  }`}
                  aria-label={
                    sourceFavorites.includes(currentChannel.id)
                      ? 'Desfavoritar canal atual'
                      : 'Favoritar canal atual'
                  }
                  onClick={() => toggleFavorite(currentChannel.id)}
                >
                  <Star
                    size={19}
                    fill={sourceFavorites.includes(currentChannel.id) ? 'currentColor' : 'none'}
                  />
                </button>
              </section>
              {currentProgram && (
                <section className="program-guide" aria-label="Programação">
                  <div className="program-current">
                    <span>AGORA {isDemoMode && '• EXEMPLO'}</span>
                    <div>
                      <strong>{currentProgram.title}</strong>
                      <small>
                        {time(currentProgram.start)} — {time(currentProgram.end)}
                      </small>
                    </div>
                    <div className="epg-progress">
                      <i style={{ width: `${isDemoMode ? 37 : progress}%` }} />
                    </div>
                  </div>
                  <ChevronRight size={17} />
                  <div className="program-next">
                    <span>A SEGUIR</span>
                    <strong>{upcoming?.title ?? 'Sem próximos programas'}</strong>
                    <small>
                      {upcoming ? `${time(upcoming.start)} — ${time(upcoming.end)}` : 'Aguarde novas informações'}
                    </small>
                  </div>
                </section>
              )}
            </>
          )}

          {!tv.loading && isDemoMode && (
            <div className="demo-notice" role="status">
              <Info size={18} />
              <p>
                Você está no <strong>modo demonstração.</strong> Conecte sua API para assistir aos seus canais.
              </p>
              <button onClick={() => setSettings(true)}>
                Conectar API
                <ArrowRight size={15} />
              </button>
              <button
                className="retry-api"
                aria-label="Tentar conectar à API novamente"
                onClick={tv.retry}
              >
                <RefreshCw size={15} />
              </button>
            </div>
          )}

          {tv.storageError && (
            <p role="alert" className="form-error">
              Seu navegador não permitiu salvar as preferências.
            </p>
          )}

          <footer className="main-footer">
            <span>Um mundo de conteúdo. Um só lugar.</span>
            <button onClick={() => setShortcuts(true)}>
              <Keyboard size={14} />
              Dica: use <kbd>←</kbd>
              <kbd>→</kbd> para trocar de canal
            </button>
          </footer>
          </div>
          <ChannelGuide channels={sourceChannels} filtered={filteredList} favorites={sourceFavorites} currentId={currentChannel.id} category={category} query={query} signals={signals} demo={isDemoMode} loading={api.loading || tv.loading} error={api.error} onCategory={setCategory} onSelect={selectChannel} onFavorite={toggleFavorite} onQuery={value => { void navigate({ to: '/', search: previous => ({ ...(previous.category ? { category: previous.category } : {}), ...(value ? { q: value } : {}) }), replace: true }); }} />
        </main>
      </div>

      <Settings
        
        key={tv.apiUrl}
  open={settings}
  onOpenChange={setSettings}
  apiUrl={tv.apiUrl}
  onSave={tv.saveApi}
  onImportFile={api.importFile}
  onClearChannels={async () => {
    await api.clearChannels();
    setApiCurrentId(null);
  }}
  importing={api.loading}
  apiError={api.error}
  apiChannelsCount={api.channels.length}
      />
      <Shortcuts open={shortcuts} onOpenChange={setShortcuts} />
      {tv.ready && (
        <span data-testid="app-ready" className="sr-only">
          Player pronto
        </span>
      )}
    </div>
  );
}
