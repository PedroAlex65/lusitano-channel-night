import { describe, expect, it } from 'vitest';
import { API_BASE_URL, MOCK_CHANNELS, filterChannels, nextChannel, toggleFavorite, validApiUrl, parseChannels } from '@/lib/tv';
describe('Regras do player de TV', () => {
  it('contém exatamente oito canais fictícios, sem streams reais', () => { expect(MOCK_CHANNELS).toHaveLength(8); expect(MOCK_CHANNELS.every(c => c.streamUrl === '')).toBe(true); });
  it('busca por nome instantaneamente e sem diferenciar maiúsculas', () => { expect(filterChannels(MOCK_CHANNELS, 'Todos', 'NATURE', []).map(c => c.name)).toEqual(['Nature TV']); });
  it('filtra por categoria', () => { expect(filterChannels(MOCK_CHANNELS, 'Documentários', '', []).map(c => c.name)).toEqual(['Nature TV', 'Mundo Explore']); });
  it('combina busca e categoria', () => { expect(filterChannels(MOCK_CHANNELS, 'Esportes', 'Nature', [])).toEqual([]); });
  it('exibe apenas favoritos', () => { expect(filterChannels(MOCK_CHANNELS, 'Favoritos', '', ['2']).map(c => c.name)).toEqual(['News 24']); });
  it('alterna favorito sem duplicar', () => { expect(toggleFavorite(['1'], '2')).toEqual(['1', '2']); expect(toggleFavorite(['1', '2'], '1')).toEqual(['2']); });
  it('troca de canal com retorno ao início e fim', () => { expect(nextChannel(MOCK_CHANNELS, '8', 1)?.id).toBe('1'); expect(nextChannel(MOCK_CHANNELS, '1', -1)?.id).toBe('8'); expect(nextChannel([], '1', 1)).toBeUndefined(); });
  it('usa a URL padrão especificada', () => { expect(API_BASE_URL).toBe('http://localhost:8080'); });
  it('aceita URLs HTTP e HTTPS e rejeita endereços inválidos', () => { expect(validApiUrl('https://example.com')).toBe(true); expect(validApiUrl(API_BASE_URL)).toBe(true); expect(validApiUrl('javascript:alert(1)')).toBe(false); expect(validApiUrl('não é url')).toBe(false); });
  it('aceita lista vazia da API sem substituir por mocks', () => { expect(parseChannels([])).toEqual([]); });
  it('normaliza IDs e rejeita formato inválido da API', () => { expect(parseChannels([{ id: 12, name: 'Canal', category: 'Notícias', streamUrl: 'https://example.com/a.m3u8' }])[0]?.id).toBe('12'); expect(() => parseChannels([{ name: 'Inválido' }])).toThrow(); });
});
