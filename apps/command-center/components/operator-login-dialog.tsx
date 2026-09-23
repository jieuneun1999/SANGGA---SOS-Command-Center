"use client";

import { useEffect, useRef } from "react";
import { X } from "@phosphor-icons/react";

import { useOperations } from "./operations-provider";
import styles from "../app/page.module.css";

export function OperatorLoginDialog() {
  const {
    loginOpen,
    loginUsername,
    loginPassword,
    loginError,
    loginBusy,
    setLoginUsername,
    setLoginPassword,
    submitLogin,
    closeLogin,
  } = useOperations();
  const dialogRef = useRef<HTMLDivElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!loginOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const focusTimer = window.setTimeout(() => usernameRef.current?.focus(), 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeLogin();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocusRef.current?.isConnected) {
        previousFocusRef.current.focus();
      }
      previousFocusRef.current = null;
    };
  }, [closeLogin, loginOpen]);

  if (!loginOpen) return null;

  return (
    <div className={styles.loginBackdrop}>
      <div
        ref={dialogRef}
        className={styles.loginCard}
        role="dialog"
        aria-modal="true"
        aria-labelledby="operator-login-title"
        aria-describedby="operator-login-hint"
      >
        <form onSubmit={submitLogin}>
          <div className={styles.loginHeader}>
            <div>
              <span className={styles.eyebrow}>Operator access</span>
              <h2 id="operator-login-title">Sign in to operations</h2>
            </div>
            <button
              className={styles.inspectorClose}
              type="button"
              aria-label="Close operator sign-in"
              onClick={closeLogin}
            >
              <X size={18} weight="bold" aria-hidden="true" />
            </button>
          </div>
          <p className={styles.loginHint} id="operator-login-hint">
            Use an authorized ResQCity operator account to commit Oracle-backed actions.
          </p>
          <label className={styles.loginField}>
            <span>Username</span>
            <input
              ref={usernameRef}
              autoComplete="username"
              value={loginUsername}
              onChange={(event) => setLoginUsername(event.target.value)}
              required
            />
          </label>
          <label className={styles.loginField}>
            <span>Password</span>
            <input
              autoComplete="current-password"
              type="password"
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
              required
            />
          </label>
          {loginError ? (
            <p className={styles.operationalError} role="alert">
              {loginError}
            </p>
          ) : null}
          <div className={styles.loginActions}>
            <button className={styles.secondaryAction} type="button" onClick={closeLogin}>
              Cancel
            </button>
            <button className={styles.primaryAction} type="submit" disabled={loginBusy}>
              {loginBusy ? "Signing in…" : "Sign in"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
