"use client";
import { useEffect, useState } from "react";
import { KaenEvent } from "./api";

/** SSE over fetch (EventSource cannot send the Authorization header). Every event comes from persisted backend state. */
export function useDealEvents(dealId: string) {
  const [events, setEvents] = useState<KaenEvent[]>([]);
  const [conn, setConn] = useState<"connecting" | "live" | "ended" | "error">("connecting");
  useEffect(() => {
    const ctl = new AbortController();
    (async () => {
      try {
        const res = await fetch(`/api/negotiations/${dealId}/events`, { credentials: "same-origin", signal: ctl.signal });
        if (!res.ok || !res.body) throw new Error("stream rejected");
        setConn("live");
        const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const parts = buf.split("\n\n"); buf = parts.pop() ?? "";
          for (const p of parts) {
            if (!p.startsWith("data: ")) continue;
            const ev = JSON.parse(p.slice(6)) as KaenEvent;
            if (ev.event === "STREAM_END") { setConn("ended"); return; }
            setEvents((prev) => [...prev, ev]);
          }
        }
        setConn("ended");
      } catch { if (!ctl.signal.aborted) setConn("error"); }
    })();
    return () => ctl.abort();
  }, [dealId]);
  return { events, conn };
}
