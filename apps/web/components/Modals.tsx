"use client";
import { useEffect } from "react";
import type { KaenEvent } from "@/lib/api";

export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => { if (!open) return; const h = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [open, onClose]);
  if (!open) return null;
  return (<div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label={title} className="card w-full max-w-lg" onClick={(e) => e.stopPropagation()}><h2 className="font-mono text-sm tracking-widest mb-3">{title}</h2>{children}</div></div>);
}

type Confirm = { open: boolean; title: string; busy?: boolean; confirmLabel: string; onConfirm: () => void; onClose: () => void; children: React.ReactNode };
export function ConfirmationModal(p: Confirm) {
  return (<Modal open={p.open} title={p.title} onClose={p.onClose}>{p.children}
    <div className="flex justify-end gap-3 mt-4"><button className="btn" onClick={p.onClose}>Cancel</button><button className="btn" disabled={p.busy} onClick={p.onConfirm}>{p.busy ? "Working…" : p.confirmLabel}</button></div></Modal>);
}

const R = ({ k, v }: { k: string; v: unknown }) => <div className="flex justify-between border-t border-line py-1 text-sm"><span className="text-mute">{k}</span><span className="font-mono">{String(v ?? "NOT SPECIFIED")}</span></div>;

export function GuardrailBlockModal({ event, onClose }: { event: KaenEvent | undefined; onClose: () => void }) {
  return (<Modal open={!!event} title="GUARDRAIL BLOCKED A PROPOSAL" onClose={onClose}>{event && <>
    <R k="Proposing agent" v={event.agent} /><R k="Round" v={event.round} /><R k="Attempted value (price)" v={event.proposed_price} /><R k="Violated rule" v={event.rule} />
    <R k="Allowed value" v="Enforced server-side; the exact limit is not shown to your role" />
    <p className="text-xs text-mute mt-3">Deterministic code rejected this proposal. The negotiation continues with the agent&apos;s previous valid offer.</p>
    <div className="flex justify-end mt-4"><button className="btn" onClick={onClose}>Acknowledge</button></div></>}</Modal>);
}

export function MediatorProposalModal({ open, price, gap, round, onAction, onClose, busy }: { open: boolean; price?: number; gap?: number; round?: number; busy?: boolean; onAction: (a: string) => void; onClose: () => void }) {
  return (<Modal open={open} title="MEDIATOR PROPOSAL" onClose={onClose}>
    <R k="Round" v={round} /><R k="Current gap" v={gap} /><R k="Proposed price" v={price} /><R k="Affected terms" v="Price" /><R k="Rationale" v="PRICE GAP / STALEMATE" />
    <div className="flex flex-wrap gap-2 mt-4">{["EVALUATE", "DISMISS", "ACCEPT", "COUNTER", "ESCALATE"].map((a) => <button key={a} className="btn" disabled={busy} onClick={() => onAction(a)}>{a}</button>)}</div></Modal>);
}

type Settle = Record<string, unknown>;
export function SettlementApprovalModal(p: { open: boolean; deal: { id: number; buyer: string; seller: string; product: string }; s: Settle; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (<ConfirmationModal open={p.open} title="APPROVE SETTLEMENT" confirmLabel="Approve & sign" busy={p.busy} onConfirm={p.onConfirm} onClose={p.onClose}>
    <R k="Deal" v={`KAEN-${p.deal.id}`} /><R k="Buyer" v={p.deal.buyer} /><R k="Seller" v={p.deal.seller} /><R k="Product" v={p.deal.product} /><R k="Final price" v={p.s.price} />
    <R k="Quantity" v={p.s.quantity} /><R k="Delivery (days)" v={p.s.delivery_days} /><R k="Payment" v={p.s.payment_terms} /><R k="Warranty (months)" v={p.s.warranty_months} />
    <p className="text-xs text-mute mt-3">Your approval is recorded against your account. The server re-checks your role.</p></ConfirmationModal>);
}

export function ContractExecutionModal(p: { open: boolean; status: string; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (<ConfirmationModal open={p.open} title="EXECUTE CONTRACT" confirmLabel="Execute contract" busy={p.busy} onConfirm={p.onConfirm} onClose={p.onClose}>
    <R k="Approval status" v={p.status} /><p className="text-sm text-amber-400 mt-3">Execution is final. The server rejects it unless a human has approved the settlement.</p></ConfirmationModal>);
}
