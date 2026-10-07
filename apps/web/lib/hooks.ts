"use client";
import { useEffect, useState, useCallback } from "react";
import { api, Deal, KaenEvent } from "./api";
import { useDealEvents } from "./useDealEvents";

export interface SessionUser {
  user_id: number;
  org_id: number;
  role: string;
}

export function useCurrentUser() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<SessionUser>("/api/auth/session")
      .then((u) => { setUser(u); setLoading(false); })
      .catch((e: Error) => { setError(e.message); setLoading(false); });
  }, []);

  return { user, loading, error };
}

export function useDeals(status?: string, q?: string) {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (q) params.set("q", q);
    const qs = params.toString() ? `?${params.toString()}` : "";
    api<Deal[]>(`/api/deals${qs}`)
      .then((d) => { setDeals(d); setLoading(false); })
      .catch((e: Error) => { setError(e.message); setLoading(false); });
  }, [status, q]);

  useEffect(() => { refetch(); }, [refetch]);

  return { deals, loading, error, refetch };
}

export function useDeal(dealId: string) {
  const [deal, setDeal] = useState<Deal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(() => {
    if (!dealId) return;
    api<Deal>(`/api/deals/${dealId}`)
      .then((d) => { setDeal(d); setLoading(false); })
      .catch((e: Error) => { setError(e.message); setLoading(false); });
  }, [dealId]);

  useEffect(() => { refetch(); }, [refetch]);

  return { deal, loading, error, refetch };
}

export function useCreateDeal() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createDeal = async (dealData: unknown): Promise<Deal> => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<Deal>("/api/deals", { method: "POST", body: JSON.stringify(dealData) });
      setLoading(false);
      return res;
    } catch (e) {
      const msg = (e as Error).message;
      setError(msg);
      setLoading(false);
      throw e;
    }
  };

  return { createDeal, loading, error };
}

export function useStartNegotiation() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startNegotiation = async (dealId: string): Promise<{ status: string }> => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ status: string }>(`/api/deals/${dealId}/start`, { method: "POST" });
      setLoading(false);
      return res;
    } catch (e) {
      const msg = (e as Error).message;
      setError(msg);
      setLoading(false);
      throw e;
    }
  };

  return { startNegotiation, loading, error };
}

export function useNegotiationEvents(dealId: string) {
  return useDealEvents(dealId);
}

export function useSettlement(dealId: string) {
  const { deal, loading, error, refetch } = useDeal(dealId);
  return { settlement: deal?.settlement ?? null, status: deal?.status ?? null, loading, error, refetch };
}

export function useApproveSettlement() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const approveSettlement = async (dealId: string): Promise<Deal> => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<Deal>(`/api/deals/${dealId}/approve`, { method: "POST" });
      setLoading(false);
      return res;
    } catch (e) {
      const msg = (e as Error).message;
      setError(msg);
      setLoading(false);
      throw e;
    }
  };

  return { approveSettlement, loading, error };
}

export function useContract(dealId: string) {
  const { deal, loading, error, refetch } = useDeal(dealId);
  const contractState = deal?.settlement ? (deal.settlement as Record<string, unknown>).contract : null;
  return { contractState, deal, loading, error, refetch };
}

export function useExecuteContract() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const executeContract = async (dealId: string): Promise<Deal> => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<Deal>(`/api/deals/${dealId}/contract`, { method: "POST" });
      setLoading(false);
      return res;
    } catch (e) {
      const msg = (e as Error).message;
      setError(msg);
      setLoading(false);
      throw e;
    }
  };

  return { executeContract, loading, error };
}

export function useMediatorAction() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendAction = async (dealId: string, action: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ recorded: string; note: string }>(`/api/negotiations/${dealId}/mediator/${action}`, { method: "POST" });
      setLoading(false);
      return res;
    } catch (e) {
      const msg = (e as Error).message;
      setError(msg);
      setLoading(false);
      throw e;
    }
  };

  return { sendAction, loading, error };
}

export function useMarketIntelligence(dealId: string) {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!dealId) return;
    api<Record<string, unknown>>(`/api/deals/${dealId}/market`)
      .then((d) => { setData(d); setLoading(false); })
      .catch((e: Error) => { setError(e.message); setLoading(false); });
  }, [dealId]);

  return { marketData: data, loading, error };
}

export function useDealHealth(dealId: string) {
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!dealId) return;
    api<Record<string, unknown>>(`/api/deals/${dealId}/health`)
      .then((h) => { setHealth(h); setLoading(false); })
      .catch((e: Error) => { setError(e.message); setLoading(false); });
  }, [dealId]);

  return { health, loading, error };
}

export function useAnalytics() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Record<string, unknown>>("/api/analytics")
      .then((d) => { setData(d); setLoading(false); })
      .catch((e: Error) => { setError(e.message); setLoading(false); });
  }, []);

  return { analyticsData: data, loading, error };
}

export function useHistory(status: string = "", q: string = "", page: number = 1) {
  const [history, setHistory] = useState<{ total: number; items: unknown[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ total: number; items: unknown[] }>(`/api/history?status=${status}&q=${encodeURIComponent(q)}&page=${page}`)
      .then((h) => { setHistory(h); setLoading(false); })
      .catch((e: Error) => { setError(e.message); setLoading(false); });
  }, [status, q, page]);

  return { history, loading, error };
}
