import {
  Star,
  Radio,
  Leaf,
  Globe,
  Trophy,
  Clapperboard,
  Sparkles,
  Smile,
  Music2,
  Compass,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Channel } from '@/lib/tv';

const icons = [Leaf, Globe, Trophy, Clapperboard, Sparkles, Smile, Music2, Compass];
const marks = ['nature', 'NEWS', 'arena', 'cine+', 'viva', 'kids', 'music', 'mundo'];

function getSafeLogoUrl(logo: string | null | undefined): string {
  const trimmed = logo?.trim() ?? '';
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? trimmed : '';
  } catch {
    return '';
  }
}

export function ChannelLogo({ channel, small = false }: { channel: Channel; small?: boolean }) {
  const [failed, setFailed] = useState(false);
  const index = Math.max(0, Number(channel.id) - 1) % icons.length;
  const Icon = icons[index] ?? Radio;
  const safeLogo = getSafeLogoUrl(channel.logo);

  useEffect(() => {
    setFailed(false);
  }, [safeLogo]);

  return (
    <div className={`channel-logo tone-${index} ${small ? 'small' : ''}`}>
      {safeLogo && !failed ? (
        <img
          src={safeLogo}
          alt={`Logo ${channel.name}`}
          onError={() => setFailed(true)}
        />
      ) : (
        <>
          <Icon size={small ? 19 : 27} strokeWidth={1.8} />
          {!small && <span>{marks[index] ?? channel.name}</span>}
        </>
      )}
    </div>
  );
}

export function ChannelCard({
  channel,
  active,
  favorite,
  onSelect,
  onFavorite,
}: {
  channel: Channel;
  active: boolean;
  favorite: boolean;
  onSelect: () => void;
  onFavorite: () => void;
}) {
  return (
    <article className={`channel-card ${active ? 'active' : ''}`}>
      <button
        className={`favorite-button ${favorite ? 'is-favorite' : ''}`}
        onClick={onFavorite}
        aria-label={`${favorite ? 'Remover' : 'Adicionar'} ${channel.name} ${
          favorite ? 'dos' : 'aos'
        } favoritos`}
      >
        <Star size={16} fill={favorite ? 'currentColor' : 'none'} />
      </button>

      <button
        className="channel-select"
        onClick={onSelect}
        aria-label={`Assistir ${channel.name}`}
      >
        <ChannelLogo channel={channel} />
        <strong>{channel.name}</strong>
        <span>{channel.category}</span>
        {active ? (
          <div className="watching">
            <span className="equalizer">
              <i />
              <i />
              <i />
            </span>{' '}
            Assistindo agora
          </div>
        ) : (
          <div className="channel-live">
            <span /> AO VIVO
          </div>
        )}
      </button>
    </article>
  );
}

export function ChannelGrid({
  channels,
  currentId,
  favorites,
  onSelect,
  onFavorite,
}: {
  channels: Channel[];
  currentId: string;
  favorites: string[];
  onSelect: (channel: Channel) => void;
  onFavorite: (id: string) => void;
}) {
  return (
    <div className="channel-grid">
      {channels.map((channel) => (
        <ChannelCard
          key={channel.id}
          channel={channel}
          active={channel.id === currentId}
          favorite={favorites.includes(channel.id)}
          onSelect={() => onSelect(channel)}
          onFavorite={() => onFavorite(channel.id)}
        />
      ))}
    </div>
  );
}
