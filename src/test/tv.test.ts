import { describe, expect, it } from 'vitest';
import { API_BASE_URL, MOCK_CHANNELS, groupChannels, getSignalStatus, filterChannels, nextChannel, toggleFavorite, validApiUrl, parseChannels } from '@/lib/tv';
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

describe('Guia de canais', () => {
  it('preserva a ordem de categorias da playlist e ordena nomes dentro dos grupos', () => {
    const input = [
      { ...MOCK_CHANNELS[0]!, id: 'a', category: 'Esportes', name: 'Zeta' },
      { ...MOCK_CHANNELS[0]!, id: 'b', category: 'Filmes', name: 'Cinema' },
      { ...MOCK_CHANNELS[0]!, id: 'c', category: 'Esportes', name: 'Arena' },
    ];
    expect(groupChannels(input).map(g => [g.category, g.channels.map(c => c.name)])).toEqual([['Esportes', ['Arena', 'Zeta']], ['Filmes', ['Cinema']]]);
    expect(input.map(c => c.name)).toEqual(['Zeta', 'Cinema', 'Arena']);
  });
  it('agrupa variantes FHD e H.265 junto ao nome base', () => {
    const input = ['Nova H.265', 'Nova News', 'Nova FHD', 'Nova', 'Arena'].map((name, index) => ({ ...MOCK_CHANNELS[0]!, id: String(index), name }));
    expect(groupChannels(input)[0]?.channels.map(c => c.name)).toEqual(['Arena', 'Nova', 'Nova FHD', 'Nova H.265', 'Nova News']);
  });
  it('não declara sinal online antes de haver mídia reproduzível', () => {
    expect(getSignalStatus(false, false, false, false)).toBe('loading');
    expect(getSignalStatus(false, false, false, true)).toBe('online');
  });
  it('mostra conexão durante tentativas e falha ao ocorrer erro', () => {
    expect(getSignalStatus(false, false, true, true)).toBe('loading');
    expect(getSignalStatus(false, true, true, true)).toBe('offline');
  });
  it('não apresenta a demonstração como sinal confirmado', () => {
    expect(getSignalStatus(true, false, false, true)).toBe('idle');
  });
});
