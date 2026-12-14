import type { AcceptanceMode, Analysis, Automaton, ExampleInfo, SimResult } from "./types";

/** Base da API. Vazio = mesma origem (Vercel e proxy do Vite). */
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export class ApiError extends Error {}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    throw new ApiError("Não foi possível falar com o servidor (backend Python offline?).");
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const detail = data?.detail;
    const msg =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((d: { msg?: string }) => d.msg).join("; ")
          : `Erro ${res.status}`;
    throw new ApiError(msg);
  }
  return data as T;
}

const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: "POST", body: JSON.stringify(body) });

export const api = {
  health: () => request<{ ok: boolean }>("/api/health"),
  analyze: (automaton: Automaton, mode: AcceptanceMode) =>
    post<Analysis>("/api/analyze", { automaton, mode }),
  simulate: (automaton: Automaton, input: string, mode: AcceptanceMode) =>
    post<SimResult>("/api/simulate", { automaton, input, mode }),
  importJson: (data: unknown) => post<{ automaton: Automaton }>("/api/import", { data }),
  exportJson: (automaton: Automaton, format: "simple" | "full") =>
    post<unknown>("/api/export", { automaton, format }),
  examples: () => request<ExampleInfo[]>("/api/examples"),
  example: (id: string) => request<{ automaton: Automaton; sample: string }>(`/api/examples/${id}`),
};
