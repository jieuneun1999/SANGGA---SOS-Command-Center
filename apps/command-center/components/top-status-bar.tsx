"use client";

import { useEffect, useState } from "react";
import { WifiHigh } from "@phosphor-icons/react/dist/csr/WifiHigh";
import { WifiSlash } from "@phosphor-icons/react/dist/csr/WifiSlash";
import { usePathname } from "next/navigation";
import { WORKSPACE_REGISTRY } from "../lib/workspace-registry";

import {
  getConnectionLabel,
  useOperations,
} from "./operations-provider";
import { SanggaBrand } from "./sangga-brand";
import { WorkspaceLink } from "./workspace-motion";
import styles from "./command-shell.module.css";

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
  const pathname = usePathname() ?? "/";
  const workspace = WORKSPACE_REGISTRY.find((item) => item.href === pathname);
  const {
    connection,
    error,
    operatorSession,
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
  const isAdmin = operatorSession?.user.role === "ADMIN";
  const roleLabel = isAdmin ? "Administrator" : "Dispatcher";
  const isAdminRoute = pathname === "/admin";
  const contextLabel = isAdminRoute
    ? { name: "Administration", subtitle: "Staff, master data & audit" }
    : workspace
      ? { name: workspace.name, subtitle: workspace.subtitle }
      : { name: "Operations", subtitle: undefined };

  return (
    <header className={styles.topStatusBar} data-testid="top-status-bar">
      <div className={styles.shellIdentity}>
        <SanggaBrand className={styles.shellBrand} />
        <p className={styles.shellContext}>
          Command Center <i aria-hidden="true">/</i> <span>{contextLabel.name}</span>
          {contextLabel.subtitle ? <small>{contextLabel.subtitle}</small> : null}
        </p>
      </div>

      <div className={styles.topStatusBarMeta}>
        <div
          className={styles.topStatusBarConnection}
          data-status={statusLabel}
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
            aria-label={`Signed in as ${operatorName} (${roleLabel})`}
            title={`Signed in as ${operatorName} (${roleLabel})`}
          >
            <span className={styles.topStatusBarOperatorLabel}>{roleLabel}</span>
            <strong>{operatorName}</strong>
            {isAdmin ? (
              <WorkspaceLink
                href="/admin"
                className={`${styles.shellAdminLink} ${isAdminRoute ? styles.shellAdminLinkActive : ""}`}
                aria-current={isAdminRoute ? "page" : undefined}
              >
                Administration
              </WorkspaceLink>
            ) : null}
            <button
              className={styles.shellTextButton}
              type="button"
              onClick={signOut}
            >
              Sign out
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
