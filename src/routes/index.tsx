import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Star, ChevronRight, LayoutGrid, Radio, Info, RefreshCw, Search, ArrowRight, Keyboard } from 'lucide-react';
import { Sidebar } from '@/components/tv/Sidebar';
import { Header } from '@/components/tv/Header';
import { VideoPlayer } from '@/components/tv/VideoPlayer';
import { ChannelGrid, ChannelLogo } from '@/components/tv/ChannelCard';
import { Settings, Shortcuts } from '@/components/tv/Settings';
import { useTV } from '@/hooks/use-tv';
import { filterChannels, nextChannel } from '@/lib/tv';
export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { q?: string; category?: string } => ({ ...(typeof search['q'] === 'string' ? { q: search['q'] } : {}), ...(typeof search['category'] === 'string' ? { category: search['category'] } : {}) }),
  head: () => ({ meta: [{ title: 'Onda TV — Sua TV, do seu jeito' }, { name: 'description', content: 'Explore seus canais, acompanhe a programação e dê o play. Player de TV com favoritos e conexão à sua API.' }, { property: 'og:title', content: 'Onda TV — Sua TV, do seu jeito' }, { property: 'og:description', content: 'Seus canais e sua programação em um único lugar.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: Index,
});
function time(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
function Index() {
  const tv = useTV();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const category = search.category ?? 'Todos';
  const query = search.q ?? '';
  const [menu, setMenu] = useState(false);
  const [settings, setSettings] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const visible = filterChannels(tv.channels, category, query, tv.favorites);
  const change = (direction: number) => { const next = nextChannel(tv.channels, tv.current.id, direction); if (next) tv.select(next); };
  const setCategory = (value: string) => { void navigate({ to: '/', search: previous => ({ ...(previous.q ? { q: previous.q } : {}), ...(value !== 'Todos' ? { category: value } : {}) }), replace: true }); };
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName) || event.target.isContentEditable) || document.querySelector('[role="dialog"]')) return;
      if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) { event.preventDefault(); change(['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1); }
      if (event.key === '/') { event.preventDefault(); document.querySelector<HTMLInputElement>('input[aria-label="Buscar canais"]')?.focus(); }
    };
    window.addEventListener('keydown', handle); return () => window.removeEventListener('keydown', handle);
  }, [change]);
  const [now, setNow] = useState(0);
  useEffect(() => { setNow(Date.now()); const interval = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(interval); }, []);
  const currentProgram = tv.demo ? tv.programs[0] : tv.programs.find(program => new Date(program.start).getTime() <= now && new Date(program.end).getTime() > now);
  const upcoming = tv.demo ? tv.programs[1] : tv.programs.find(program => new Date(program.start).getTime() > now);
  const progress = currentProgram ? Math.max(0, Math.min(100, (now - new Date(currentProgram.start).getTime()) / (new Date(currentProgram.end).getTime() - new Date(currentProgram.start).getTime()) * 100)) : 0;
  return <div className="tv-app"><Sidebar category={category} onCategory={setCategory} channels={tv.channels} favorites={tv.favorites} open={menu} onClose={() => setMenu(false)} onSettings={() => setSettings(true)} onShortcuts={() => setShortcuts(true)} demo={tv.demo}/><div className="main-shell"><Header query={query} onQuery={value => { void navigate({ to: '/', search: previous => ({ ...(previous.category ? { category: previous.category } : {}), ...(value ? { q: value } : {}) }), replace: true }); }} onSettings={() => setSettings(true)} onMenu={() => setMenu(true)}/><main>
    <div className="page-intro"><div><div className="eyebrow">SEU MOMENTO DE DESLIGAR DO RESTO</div><h1>O que vamos assistir hoje?</h1><p>Seus canais favoritos. Novas descobertas. Tudo aqui.</p></div><span className="available-badge"><Radio size={14}/>{tv.channels.length} canais disponíveis</span></div>
    {tv.channels.length > 0 && <><VideoPlayer channel={tv.current} demo={tv.demo} onNext={() => change(1)}/><section className="now-playing" aria-label="Canal atual"><div className="current-channel"><ChannelLogo key={tv.current.id} channel={tv.current} small/><div><h2>{tv.current.name}<span className="category-tag">{tv.current.category}</span></h2><p>{tv.epgLoading ? 'Carregando programação...' : currentProgram?.title ?? 'Programação não disponível'}{tv.demo && <span className="sample-label"> • Exemplo</span>}</p></div></div><button className={`current-favorite ${tv.favorites.includes(tv.current.id) ? 'is-favorite' : ''}`} aria-label={tv.favorites.includes(tv.current.id) ? 'Desfavoritar canal atual' : 'Favoritar canal atual'} onClick={() => tv.favorite(tv.current.id)}><Star size={19} fill={tv.favorites.includes(tv.current.id) ? 'currentColor' : 'none'}/></button></section>
    {currentProgram && <section className="program-guide" aria-label="Programação"><div className="program-current"><span>AGORA {tv.demo && '• EXEMPLO'}</span><div><strong>{currentProgram.title}</strong><small>{time(currentProgram.start)} — {time(currentProgram.end)}</small></div><div className="epg-progress"><i style={{ width: `${tv.demo ? 37 : progress}%` }}/></div></div><ChevronRight size={17}/><div className="program-next"><span>A SEGUIR</span><strong>{upcoming?.title ?? 'Sem próximos programas'}</strong><small>{upcoming ? `${time(upcoming.start)} — ${time(upcoming.end)}` : 'Aguarde novas informações'}</small></div></section>}</>}
    <section className="channels-section" aria-label="Lista de canais"><div className="section-heading"><div><h2>{category === 'Todos' ? 'Explore os canais' : category}<span>{visible.length}</span></h2><p>{category === 'Favoritos' ? 'Os canais que têm um lugar especial aqui.' : 'Encontre sua próxima programação favorita.'}</p></div><button className="grid-indicator" aria-label="Visualização em grade"><LayoutGrid size={18}/></button></div><div className="filter-tabs"><button className={category === 'Todos' ? 'selected' : ''} onClick={() => setCategory('Todos')}>Todos os canais</button><button className={category === 'Favoritos' ? 'selected' : ''} onClick={() => setCategory('Favoritos')}><Star size={14}/>Favoritos</button><div/><span><i/>{tv.loading ? 'Conectando à API...' : tv.demo ? 'Canais de demonstração' : 'Atualizado'}</span></div>
    {visible.length ? <ChannelGrid channels={visible} currentId={tv.current.id} favorites={tv.favorites} onSelect={tv.select} onFavorite={tv.favorite}/> : <div className="empty-state"><Search size={29}/><h3>{tv.channels.length === 0 ? 'Nenhum canal disponível' : category === 'Favoritos' && !query ? 'Seus favoritos começam aqui' : 'Nenhum canal encontrado'}</h3><p>{tv.channels.length === 0 ? 'Sua API retornou uma lista vazia.' : category === 'Favoritos' && !query ? 'Toque na estrela de um canal para encontrá-lo aqui.' : 'Experimente outro nome ou explore todas as categorias.'}</p><button className="secondary-button" onClick={() => { if (!tv.channels.length) tv.retry(); else void navigate({ to: '/', search: {}, replace: true }); }}>{tv.channels.length === 0 ? 'Tentar novamente' : 'Explorar todos os canais'}<ArrowRight size={15}/></button></div>}
    </section>{!tv.loading && tv.demo && <div className="demo-notice" role="status"><Info size={18}/><p>Você está no <strong>modo demonstração.</strong> Conecte sua API para assistir aos seus canais.</p><button onClick={() => setSettings(true)}>Conectar API<ArrowRight size={15}/></button><button className="retry-api" aria-label="Tentar conectar à API novamente" onClick={tv.retry}><RefreshCw size={15}/></button></div>}{tv.storageError && <p role="alert" className="form-error">Seu navegador não permitiu salvar as preferências.</p>}
    <footer className="main-footer"><span>Um mundo de conteúdo. Um só lugar.</span><button onClick={() => setShortcuts(true)}><Keyboard size={14}/>Dica: use <kbd>←</kbd><kbd>→</kbd> para trocar de canal</button></footer>
  </main></div><Settings key={tv.apiUrl} open={settings} onOpenChange={setSettings} apiUrl={tv.apiUrl} onSave={tv.saveApi}/><Shortcuts open={shortcuts} onOpenChange={setShortcuts}/>{tv.ready && <span data-testid="app-ready" className="sr-only">Player pronto</span>}</div>;
}
