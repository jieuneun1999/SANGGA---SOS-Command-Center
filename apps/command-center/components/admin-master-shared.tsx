"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { OperationsClientError } from "../lib/operations-client";

import styles from "./admin-workspace.module.css";

export type FieldErrors = Record<string, string>;

export type NumberParse = { ok: true; value: number | null } | { ok: false; error: string };

export function parseOptionalNumber(raw: string, label: string, opts: { min?: number; max?: number; integer?: boolean } = {}): NumberParse {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { ok: false, error: `${label} must be a number.` };
  if (opts.integer && !Number.isInteger(value)) return { ok: false, error: `${label} must be a whole number.` };
  if (opts.min !== undefined && value < opts.min) return { ok: false, error: `${label} must be at least ${opts.min}.` };
  if (opts.max !== undefined && value > opts.max) return { ok: false, error: `${label} must be at most ${opts.max}.` };
  return { ok: true, value };
}

export function parseCoordinates(latRaw: string, lngRaw: string, errors: FieldErrors, latKey: string, lngKey: string) {
  const lat = parseOptionalNumber(latRaw, "Latitude", { min: -90, max: 90 });
  const lng = parseOptionalNumber(lngRaw, "Longitude", { min: -180, max: 180 });
  if (!lat.ok) errors[latKey] = lat.error;
  if (!lng.ok) errors[lngKey] = lng.error;
  if (lat.ok && lng.ok && (lat.value === null) !== (lng.value === null)) {
    errors[lat.value === null ? latKey : lngKey] = "Enter both latitude and longitude, or leave both blank.";
  }
  return { latitude: lat.ok ? lat.value : null, longitude: lng.ok ? lng.value : null };
}

export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof OperationsClientError) {
    if (error.status === 401) return "Your session expired. Sign in again to continue.";
    return error.message || fallback;
  }
  return fallback;
}

export function isConflict(error: unknown): boolean {
  return error instanceof OperationsClientError && error.status === 409;
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <span id={id} role="alert" style={{ color: "#ffb4b9", fontSize: 12 }}>
      {message}
    </span>
  );
}

export function ReadOnlyField({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className={styles.field}>
      <span>{label}</span>
      <output
        aria-label={label}
        style={{
          minHeight: 38,
          display: "flex",
          alignItems: "center",
          padding: "7px 10px",
          borderRadius: 5,
          border: "1px dashed var(--rc-border-strong)",
          color: "var(--rc-text)",
          fontFamily: "var(--font-mono, ui-monospace, monospace)",
          fontSize: 13,
        }}
      >
        {value}
      </output>
      {hint ? <small style={{ fontSize: 11.5 }}>{hint}</small> : null}
    </div>
  );
}

export type LifecycleAction = {
  key: string;
  label: string;
  tone: "secondary" | "danger";
  description: string;
  /** Known locally to be refused by the server; the server check remains authoritative. */
  blocked?: boolean;
  onRun: () => void;
};

export function LifecycleCard({ title, actions, busy }: { title: string; actions: LifecycleAction[]; busy: boolean }) {
  if (actions.length === 0) return null;
  return (
    <section className={styles.card} aria-label={title} style={{ borderColor: "rgb(255 70 80 / 0.22)" }}>
      <div className={styles.cardHeader}>
        <h2>{title}</h2>
      </div>
      <div style={{ display: "grid", gap: 10, padding: "12px 16px 16px" }}>
        {actions.map((action) => (
          <div key={action.key} style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--rc-text-muted)", flex: 1 }}>{action.description}</p>
            <button
              type="button"
              className={action.tone === "danger" ? styles.buttonDanger : styles.buttonSecondary}
              disabled={busy || action.blocked}
              onClick={action.onRun}
            >
              {action.label}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export type ConfirmRequest = {
  title: string;
  body: string;
  confirmLabel: string;
  tone: "danger" | "secondary";
  run: () => Promise<void>;
};

export function ConfirmDialog({
  request,
  busy,
  error,
  fallbackAction,
  onCancel,
  onConfirm,
}: {
  request: ConfirmRequest | null;
  busy: boolean;
  error: string | null;
  fallbackAction: { label: string; run: () => void } | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (request && !dialog.open) dialog.showModal();
    if (!request && dialog.open) dialog.close();
  }, [request]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="admin-confirm-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      style={{
        maxWidth: 440,
        width: "calc(100% - 32px)",
        padding: 0,
        border: "1px solid var(--dashboard-border)",
        borderRadius: 10,
        background: "var(--rc-canvas-elevated, #0e1724)",
        color: "var(--rc-text)",
        boxShadow: "0 24px 60px rgb(0 0 0 / 0.55)",
      }}
    >
      {request ? (
        <div style={{ display: "grid", gap: 14, padding: 20 }}>
          <h2 id="admin-confirm-title" style={{ margin: 0, fontSize: 16 }}>
            {request.title}
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: "var(--rc-text-muted)", lineHeight: 1.5 }}>{request.body}</p>
          {error ? (
            <div className={styles.bannerError} role="alert">
              {error}
            </div>
          ) : null}
          <div className={styles.actionsRow} style={{ justifyContent: "flex-end" }}>
            <button type="button" className={styles.buttonSecondary} onClick={onCancel} disabled={busy} autoFocus>
              {error ? "Close" : "Cancel"}
            </button>
            {error && fallbackAction ? (
              <button type="button" className={styles.buttonSecondary} onClick={fallbackAction.run} disabled={busy}>
                {fallbackAction.label}
              </button>
            ) : null}
            {!error ? (
              <button
                type="button"
                className={request.tone === "danger" ? styles.buttonDanger : styles.buttonPrimary}
                onClick={onConfirm}
                disabled={busy}
              >
                {busy ? "Working…" : request.confirmLabel}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

export function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className={styles.field} style={{ flex: "1 1 180px" }}>
      <span className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
        {label}
      </span>
      <input type="search" placeholder={label} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

export function matches(query: string, ...values: (string | number | null | undefined)[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return values.some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(q));
}

export function SectionHeading({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className={styles.toolbar}>
      <strong style={{ fontSize: 14, flex: "0 0 auto" }}>{children}</strong>
      {actions}
    </div>
  );
}
