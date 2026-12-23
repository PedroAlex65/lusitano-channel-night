import { useEffect, useState } from 'react';
import {
  API_BASE_URL,
  MOCK_CHANNELS,
  mockPrograms,
  parseChannels,
  parsePrograms,
  toggleFavorite,
  type Channel,
  type Program,
} from '@/lib/tv';

export function useTV() {
  const [channels, setChannels] = useState<Channel[]>(MOCK_CHANNELS);
  const [current, setCurrent] = useState<Channel>(MOCK_CHANNELS[0]!);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [apiUrl, setApiUrl] = useState(API_BASE_URL);
  const [ready, setReady] = useState(false);
  const [demo, setDemo] = useState(true);
  const [loading, setLoading] = useState(true);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [epgLoading, setEpgLoading] = useState(false);
  const [reload, setReload] = useState(0);
  const [storageError, setStorageError] = useState(false);

  const baseUrl = apiUrl.replace(/\/+$/, '').replace(/\/api$/i, '');

  const store = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      setStorageError(true);
    }
  };

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem('onda:favorites') ?? '[]');
      if (Array.isArray(saved)) {
        setFavorites(saved.filter((id): id is string => typeof id === 'string'));
      }
      setApiUrl(localStorage.getItem('onda:api') ?? API_BASE_URL);
      const last = localStorage.getItem('onda:last');
      const found = MOCK_CHANNELS.find((channel) => channel.id === last);
      if (found) setCurrent(found);
    } catch {
      setStorageError(true);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;

    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);

    fetch(`${baseUrl}/api/channels`, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('API indisponível');
        const result = parseChannels(await response.json());
        if (cancelled) return;

        setChannels(result);
        setDemo(false);

        let last: string | null = null;
        try {
          last = localStorage.getItem('onda:last');
        } catch {
          setStorageError(true);
        }

        const selected = result.find((c) => c.id === last) ?? result[0];
        if (selected) setCurrent(selected);
      })
      .catch(() => {
        if (!cancelled) {
          setChannels(MOCK_CHANNELS);
          setDemo(true);
          setCurrent(
            (previous) => MOCK_CHANNELS.find((c) => c.id === previous.id) ?? MOCK_CHANNELS[0]!,
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [baseUrl, ready, reload]);

  useEffect(() => {
    if (!ready || loading) return;

    if (demo) {
      setPrograms(mockPrograms(current));
      setEpgLoading(false);
      return;
    }

    const controller = new AbortController();
    setPrograms([]);
    setEpgLoading(true);

    const load = () =>
     fetch(`${baseUrl}/api/epg/${encodeURIComponent(current.id)}`, {
  signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
})
        .then(async (response) => {
          if (!response.ok) throw new Error('EPG indisponível');
          const items = parsePrograms(await response.json());
          if (!controller.signal.aborted) setPrograms(items);
          return items;
        })
        .catch(() => {
          if (!controller.signal.aborted) setPrograms([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setEpgLoading(false);
        });

    void load();
    const interval = window.setInterval(() => {
      void load();
    }, 60000);

    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [current, baseUrl, demo, ready, loading]);

  const select = (channel: Channel) => {
    setCurrent(channel);
    store('onda:last', channel.id);
  };

  const favorite = (id: string) => {
    const next = toggleFavorite(favorites, id);
    setFavorites(next);
    store('onda:favorites', JSON.stringify(next));
  };

  const saveApi = (url: string) => {
    const normalized = url.replace(/\/$/, '');
    setApiUrl(normalized);
    store('onda:api', normalized);
    setReload((value) => value + 1);
  };

  return {
    channels,
    current,
    favorites,
    apiUrl,
    demo,
    loading,
    ready,
    programs,
    epgLoading,
    storageError,
    select,
    favorite,
    saveApi,
    retry: () => setReload((value) => value + 1),
  };
}
