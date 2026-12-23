import { useCallback, useMemo, useState } from "react";
import { channelsApi, type Channel } from "../service/channelsApi";

export function normalizeCategoryLabel(category: string): string {
  return category
    .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function useChannels() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const importFile = useCallback(async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const data = await channelsApi.importPlaylist(file);
      setChannels(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao importar playlist.");
    } finally {
      setLoading(false);
    }
  }, []);

  const toggleFavorite = useCallback(async (id: number) => {
    setError(null);
    try {
      const updated = await channelsApi.toggleFavorite(id);
      setChannels((prev) => prev.map((ch) => (ch.id === id ? updated : ch)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao atualizar favorito.");
    }
  }, []);

  const clearChannels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await channelsApi.clear();
      setChannels([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao limpar canais.");
    } finally {
      setLoading(false);
    }
  }, []);

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    for (const ch of channels) {
      const clean = normalizeCategoryLabel(ch.category) || ch.category;
      if (!map.has(clean)) map.set(clean, ch.category);
    }
    return Array.from(map.keys()).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [channels]);

  const filteredChannels = useMemo(() => {
    const term = search.trim().toLowerCase();
    return channels.filter((ch) => {
      if (onlyFavorites && !ch.favorite) return false;
      if (selectedCategory !== "ALL") {
        const clean = normalizeCategoryLabel(ch.category) || ch.category;
        if (clean !== selectedCategory) return false;
      }
      if (term && !ch.name.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [channels, onlyFavorites, selectedCategory, search]);

  return {
    channels,
    filteredChannels,
    categories,
    selectedCategory,
    setSelectedCategory,
    search,
    setSearch,
    onlyFavorites,
    setOnlyFavorites,
    loading,
    error,
    importFile,
    toggleFavorite,
    clearChannels,
  };
}
