"use client";

import { useEffect, useState } from "react";
import { WifiHigh, WifiSlash } from "@phosphor-icons/react";

import {
  getConnectionLabel,
  useOperations,
} from "./operations-provider";
import styles from "../app/page.module.css";

function formatClock(value: Date | null): string {
  if (!value) return "--:--:--";
  return new Intl.DateTimeFormat("en-PH", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(value);
}

function formatDate(value: Date | null): string {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-PH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(value);
}

export function TopStatusBar() {
  const {
    connection,
    error,
    operatorSession,
    openLogin,
    signOut,
  } = useOperations();
  const [clock, setClock] = useState<Date | null>(null);

  useEffect(() => {
    const updateClock = () => setClock(new Date());
    updateClock();
    const timer = window.setInterval(updateClock, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const attention = Boolean(error) || connection === "error";
  const operational = connection === "connected" && !attention;
  const statusLabel = attention
    ? "Attention"
    : operational
      ? "Operational"
      : connection === "connecting"
        ? "Connecting"
        : "Disconnected";
  const operatorName = operatorSession
    ? operatorSession.user.displayName || operatorSession.user.username
    : null;

  return (
    <header className={styles.topStatusBar} data-testid="top-status-bar">
      <div className={styles.shellIdentity}>
        <div className={styles.shellBrandMark} aria-hidden="true">
          <svg viewBox="0 0 32 36" focusable="false">
            <path d="M16 1.5 29 6.2v10.4c0 8.1-5.2 14.8-13 17.8C8.2 31.4 3 24.7 3 16.6V6.2z" />
            <path d="M16 9v14M9 16h14" className={styles.shellBrandMarkCross} />
          </svg>
        </div>
        <div>
          <p className={styles.shellBrandName}>ResQCity</p>
          <p className={styles.shellBrandSubtitle}>Operations Command Center</p>
        </div>
      </div>

      <div className={styles.topStatusBarMeta}>
        <div
          className={styles.topStatusBarConnection}
          role="status"
          aria-label={`${statusLabel}: ${getConnectionLabel(connection)}`}
          aria-live="polite"
        >
          <span
            className={`${styles.shellStatusDot} ${
              attention
                ? styles.shellStatusDotAttention
                : operational
                  ? styles.shellStatusDotOperational
                  : styles.shellStatusDotPending
            }`}
            aria-hidden="true"
          />
          <span>{statusLabel}</span>
          <span className={styles.shellStatusDetail}>{getConnectionLabel(connection)}</span>
          {connection === "connected" ? (
            <WifiHigh size={15} weight="bold" aria-hidden="true" />
          ) : (
            <WifiSlash size={15} weight="bold" aria-hidden="true" />
          )}
        </div>

        <time
          className={styles.topStatusBarClock}
          data-testid="top-status-clock"
          aria-label={clock ? `${formatClock(clock)}, ${formatDate(clock)}` : "Current time unavailable"}
          dateTime={clock?.toISOString()}
          title={formatDate(clock)}
        >
          <strong>{formatClock(clock)}</strong>
          <span>{formatDate(clock)}</span>
        </time>

        {operatorSession ? (
          <div
            className={styles.topStatusBarOperator}
            role="group"
            aria-label={`Signed in as ${operatorName}`}
            title={`Signed in as ${operatorName}`}
          >
            <span className={styles.topStatusBarOperatorLabel}>Operator</span>
            <strong>{operatorName}</strong>
            <button
              className={styles.shellTextButton}
              type="button"
              onClick={signOut}
            >
              Sign out
            </button>
          </div>
        ) : (
          <button
            className={styles.topStatusBarAccess}
            type="button"
            onClick={openLogin}
          >
            Operator access
          </button>
        )}
      </div>
    </header>
  );
}
