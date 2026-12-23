export interface Channel {
  id: number;
  name: string;
  logo: string | null;
  streamUrl: string;
  category: string;
  favorite: boolean;
}

export interface ApiErrorBody {
  timestamp?: string;
  status: number;
  error: string;
  message: string;
}

const API_BASE_URL =
  (import.meta.env["VITE_API_URL"])?.replace(/\/$/, "") ||
  "http://localhost:8080";


async function parseError(res: Response): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (data && typeof data === "object" && "message" in data && typeof data.message === "string") return data.message;
  } catch {
    // ignora corpo não-JSON
  }
  if (res.status === 413) {
    return "O ficheiro M3U/M3U8 excede o limite de upload do servidor.";
  }
  return `Erro HTTP ${res.status}`;
}

export const channelsApi = {
  async importPlaylist(file: File): Promise<Channel[]> {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`${API_BASE_URL}/api/channels/import`, {
      method: "POST",
      body: formData,
    });

    if (!res.ok) throw new Error(await parseError(res));
    return res.json();
  },

  async list(params?: { category?: string; search?: string }): Promise<Channel[]> {
    const query = new URLSearchParams();
    if (params?.category?.trim()) query.set("category", params.category.trim());
    if (params?.search?.trim()) query.set("search", params.search.trim());

    const qs = query.toString();
    const res = await fetch(`${API_BASE_URL}/api/channels${qs ? `?${qs}` : ""}`);

    if (!res.ok) throw new Error(await parseError(res));
    return res.json();
  },

  async toggleFavorite(id: number): Promise<Channel> {
    const res = await fetch(`${API_BASE_URL}/api/channels/${id}/favorite`, {
      method: "PATCH",
    });

    if (!res.ok) throw new Error(await parseError(res));
    return res.json();
  },

  async clear(): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/api/channels`, {
      method: "DELETE",
    });

    if (!res.ok) throw new Error(await parseError(res));
  },
};
