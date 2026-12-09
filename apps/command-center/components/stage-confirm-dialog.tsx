"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import styles from "./stage-confirm-dialog.module.css";

export type StageConfirmRequest = {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  tone?: "primary" | "danger";
  /** Ask for a note that is saved with the change. Required notes block confirmation until filled. */
  reason?: { label: string; required: boolean; placeholder?: string };
  run: (reason: string) => Promise<void> | void;
};

export function StageConfirmDialog({
  request,
  busy,
  onClose,
}: {
  request: StageConfirmRequest | null;
  busy: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (request && !dialog.open) {
      setReason("");
      dialog.showModal();
    }
    if (!request && dialog.open) dialog.close();
  }, [request]);

  const missingReason = Boolean(request?.reason?.required && !reason.trim());

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="stage-confirm-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      {request ? (
        <form
          className={styles.body}
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy && !missingReason) void request.run(reason.trim());
          }}
        >
          <h2 id="stage-confirm-title">{request.title}</h2>
          <div className={styles.copy}>{request.body}</div>
          {request.reason ? (
            <label className={styles.reason}>
              <span>
                {request.reason.label}
                {request.reason.required ? " (required)" : " (optional)"}
              </span>
              <textarea
                value={reason}
                maxLength={1000}
                rows={3}
                placeholder={request.reason.placeholder}
                onChange={(event) => setReason(event.target.value)}
                disabled={busy}
              />
            </label>
          ) : null}
          <div className={styles.actions}>
            <button type="button" className={styles.secondary} onClick={onClose} disabled={busy} autoFocus>
              Go back
            </button>
            <button
              type="submit"
              className={request.tone === "danger" ? styles.danger : styles.primary}
              disabled={busy || missingReason}
            >
              {busy ? "Working…" : request.confirmLabel}
            </button>
          </div>
        </form>
      ) : null}
    </dialog>
  );
}
