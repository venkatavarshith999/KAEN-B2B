// Auth is an HTTP-only session cookie set by the backend; JavaScript never sees the token.

export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, { ...init, credentials: "same-origin", headers: { "Content-Type": "application/json", ...init.headers } });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { detail?: unknown };
    throw new ApiError(res.status, typeof body.detail === "string" ? body.detail : "Request failed");
  }
  return res.json() as Promise<T>;
}

export type Deal = { id: number; buyer: string; seller: string; product: string; category?: string; quantity: number; delivery_days: number; max_rounds?: number; status: string; settlement: Record<string, unknown> | null };
export type KaenEvent = { id?: number; event: string; round?: number; agent?: string; verdict?: string; rule?: string; price?: number; proposed_price?: number; gap?: number; reason?: string; final_gap?: number; zopa?: { buyer_ceiling: number; seller_floor: number; overlap: number; exists: boolean }; status?: string; user?: string };
