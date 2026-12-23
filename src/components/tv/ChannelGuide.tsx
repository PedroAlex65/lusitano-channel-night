import { useEffect, useRef } from 'react';
import { ChevronDown, Search, Star } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChannelCard } from './ChannelCard';
import { groupChannels, type Channel, type SignalStatus } from '@/lib/tv';

interface ChannelGuideProps {
  channels: Channel[];
  filtered: Channel[];
  favorites: string[];
  currentId: string;
  category: string;
  query: string;
  signals: Record<string, SignalStatus>;
  demo: boolean;
  loading: boolean;
  error: string | null;
  onQuery: (value: string) => void;
  onCategory: (value: string) => void;
  onSelect: (channel: Channel) => void;
  onFavorite: (id: string) => void;
}

export function ChannelGuide({ channels, filtered, favorites, currentId, category, query, signals, demo, loading, error, onQuery, onCategory, onSelect, onFavorite }: ChannelGuideProps) {
  const categories = [{ name: 'Todos', count: channels.length }, { name: 'Favoritos', count: channels.filter(c => favorites.includes(c.id)).length }, ...groupChannels(channels).map(g => ({ name: g.category, count: g.channels.length }))];
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = 0; }, [category, query]);
  const current = channels.find(c => c.id === currentId);
  return (
    <section className="channel-guide" aria-label="Guia de canais">
      <div className="guide-top">
        <div className="guide-heading"><h2>Guia de canais <span>{channels.length}</span></h2><span>{loading ? 'Atualizando...' : demo ? 'Demonstração' : 'Sua playlist'}</span></div>
        <div className="search-box guide-search"><Search size={17} /><input aria-label="Buscar canais" placeholder="Buscar um canal..." value={query} onChange={e => onQuery(e.target.value)} /><kbd>/</kbd></div>
        <nav className="category-chips" aria-label="Filtrar canais por categoria">
          {categories.map(item => <button key={item.name} aria-pressed={category === item.name} className={category === item.name ? 'selected' : ''} onClick={() => onCategory(item.name)}>{item.name === 'Favoritos' && <Star size={12} />}{item.name}<span>{item.count}</span></button>)}
        </nav>
        <p className="guide-hint">{filtered.length} canais · Selecione para testar o sinal</p>
        {signals[currentId] === 'offline' && <div className="signal-alert" role="alert">{current?.name}: não foi possível conectar. Tente recarregar ou escolha outro canal.</div>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <div ref={scrollRef} className="guide-scroll" role="region" aria-label="Lista de canais">
        {groupChannels(filtered).map(group => (
          <Collapsible key={group.category} defaultOpen className="channel-group">
            <CollapsibleTrigger className="group-heading"><ChevronDown size={14} /><span>{group.category}</span><b>{group.channels.length}</b></CollapsibleTrigger>
            <CollapsibleContent><div className="channel-grid">
              {group.channels.map(channel => <ChannelCard key={channel.id} channel={channel} active={currentId === channel.id} favorite={favorites.includes(channel.id)} status={signals[channel.id] ?? 'idle'} onSelect={() => onSelect(channel)} onFavorite={() => onFavorite(channel.id)} />)}
            </div></CollapsibleContent>
          </Collapsible>
        ))}
        {!filtered.length && <div className="empty-state"><Search size={24} /><h3>Nenhum canal encontrado</h3><p>{category === 'Favoritos' ? 'Adicione canais aos favoritos usando a estrela.' : 'Experimente outro nome ou categoria.'}</p><button className="secondary-button" onClick={() => { onQuery(''); onCategory('Todos'); }}>Explorar todos os canais</button></div>}
      </div>
      <div className="guide-bottom"><span className="signal-dot online" /> Sinal confirmado somente após reprodução</div>
    </section>
  );
}
