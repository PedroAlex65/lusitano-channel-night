export type StreamType = 'MP4' | 'HLS_DIRECT' | 'FFMPEG_HLS';

export const API_BASE_URL = 'http://localhost:8080';
export interface Channel {
  id: string;
  name: string;
  logo: string;
  category: string;
  streamUrl: string;
  streamType?: StreamType;
}
export interface Program { title: string; start: string; end: string }
export const MOCK_CHANNELS: Channel[] = [
  { id: '1', name: 'Nature TV', logo: '', category: 'Documentários', streamUrl: '' },
  { id: '2', name: 'News 24', logo: '', category: 'Notícias', streamUrl: '' },
  { id: '3', name: 'Arena Sports', logo: '', category: 'Esportes', streamUrl: '' },
  { id: '4', name: 'Cine Plus', logo: '', category: 'Filmes', streamUrl: '' },
  { id: '5', name: 'Viva Mais', logo: '', category: 'Variedades', streamUrl: '' },
  { id: '6', name: 'Kids Club', logo: '', category: 'Infantil', streamUrl: '' },
  { id: '7', name: 'Music Box', logo: '', category: 'Música', streamUrl: '' },
  { id: '8', name: 'Mundo Explore', logo: '', category: 'Documentários', streamUrl: '' },
];
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function filterChannels(channels: Channel[], category: string, query: string, favorites: string[]) {
  return channels.filter(channel => (category === 'Todos' || (category === 'Favoritos' ? favorites.includes(channel.id) : channel.category === category)) && normalize(channel.name).includes(normalize(query)));
}
export function toggleFavorite(favorites: string[], id: string) { return favorites.includes(id) ? favorites.filter(item => item !== id) : [...favorites, id]; }
export function nextChannel(channels: Channel[], currentId: string, direction: number) { const index = channels.findIndex(channel => channel.id === currentId); return channels[(Math.max(index, 0) + direction + channels.length) % channels.length]; }
export function validApiUrl(value: string) { try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password; } catch { return false; } }

const VALID_STREAM_TYPES: StreamType[] = ['MP4', 'HLS_DIRECT', 'FFMPEG_HLS'];

export function parseChannels(value: unknown): Channel[] {
  if (!Array.isArray(value)) throw new Error('Formato de canais inválido');
  return value.map((item: unknown) => {
    if (!item || typeof item !== 'object' || !('id' in item) || !('name' in item) || typeof item.name !== 'string' || !('category' in item) || typeof item.category !== 'string' || !('streamUrl' in item) || typeof item.streamUrl !== 'string') throw new Error('Canal inválido');
    const rawType = 'streamType' in item && typeof item.streamType === 'string' ? item.streamType : undefined;
    const streamType = VALID_STREAM_TYPES.find(type => type === rawType);
    return {
      id: String(item.id),
      name: item.name,
      category: item.category,
      streamUrl: item.streamUrl,
      logo: 'logo' in item && typeof item.logo === 'string' ? item.logo : '',
      ...(streamType ? { streamType } : {}),
    };
  });
}
export function parsePrograms(value: unknown): Program[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => item && typeof item === 'object' && 'title' in item && typeof item.title === 'string' && 'start' in item && typeof item.start === 'string' && 'end' in item && typeof item.end === 'string' ? [{ title: item.title, start: item.start, end: item.end }] : []);
}
export function mockPrograms(channel: Channel): Program[] {
  return [{ title: channel.id === '1' ? 'Planeta Terra: um novo olhar' : `Especial ${channel.name}`, start: '2026-12-20T13:00:00-03:00', end: '2026-12-20T14:00:00-03:00' }, { title: channel.id === '1' ? 'Os segredos do oceano' : `Descubra mais • ${channel.name}`, start: '2026-12-20T14:00:00-03:00', end: '2026-12-20T15:00:00-03:00' }];
}

export type SignalStatus = 'idle' | 'loading' | 'online' | 'offline';
export const SIGNAL_LABELS: Record<SignalStatus, string> = {
  idle: 'Não testado', loading: 'Conectando...', online: 'Sinal disponível', offline: 'Falha no sinal',
};

function channelBaseName(name: string) {
  return normalize(name).replace(/\b(?:uhd|fhd|hd|sd|4k|1080p|720p|h[.\s-]?26[45]|hevc)\b/g, '').replace(/[()[\]|_-]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function groupChannels(channels: Channel[]) {
  const groups = new Map<string, Channel[]>();
  for (const channel of channels) {
    const group = groups.get(channel.category) ?? [];
    group.push(channel);
    groups.set(channel.category, group);
  }
  return Array.from(groups, ([category, items]) => ({
    category,
    channels: items.toSorted((a, b) => channelBaseName(a.name).localeCompare(channelBaseName(b.name), 'pt-BR', { numeric: true }) || a.name.localeCompare(b.name, 'pt-BR', { numeric: true })),
  }));
}

export function getSignalStatus(demo: boolean, error: boolean, loading: boolean, playable: boolean): SignalStatus {
  if (demo) return 'idle';
  if (error) return 'offline';
  if (loading || !playable) return 'loading';
  return 'online';
}
