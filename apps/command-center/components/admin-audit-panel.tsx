"use client";

import { ArrowClockwise } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { FileText } from "@phosphor-icons/react/dist/csr/FileText";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { useCallback, useEffect, useState } from "react";

import { OperationsClientError, type OperationsClient } from "../lib/operations-client";
import type { AdminAuditEntry } from "../lib/operational-types";
import { humanizeCode } from "../lib/display-format";

import styles from "./admin-workspace.module.css";

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);
}

function formatJson(value: unknown): string {
  if (value === null || value === undefined) return "None recorded";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function AdminAuditPanel({
  client,
  onAuthError,
}: {
  client: OperationsClient;
  onAuthError: (error: unknown) => void;
}) {
  const [entries, setEntries] = useState<AdminAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entityType, setEntityType] = useState("");
  const [actionType, setActionType] = useState("");
  const [limit, setLimit] = useState(50);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await client.fetchAdminAudit({
        entityType: entityType.trim() || undefined,
        actionType: actionType.trim() || undefined,
        limit,
      });
      setEntries(list);
      setSelectedId((previous) =>
        previous !== null && list.some((entry) => entry.auditId === previous)
          ? previous
          : list[0]?.auditId ?? null,
      );
    } catch (loadError) {
      onAuthError(loadError);
      setError(
        loadError instanceof OperationsClientError
          ? loadError.message
          : "Administrative audit trail could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [actionType, client, entityType, limit, onAuthError]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      if (!cancelled) await loadAudit();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAudit]);

  const selectedEntry = entries.find((entry) => entry.auditId === selectedId) ?? null;

  return (
    <div className={styles.split}>
      <section className={styles.register} aria-label="Administrative audit trail">
        <form
          className={styles.toolbar}
          onSubmit={(event) => {
            event.preventDefault();
            void loadAudit();
          }}
        >
          <label className={`${styles.field} ${styles.fieldGrow}`}>
            <span>Entity type</span>
            <input
              value={entityType}
              onChange={(event) => setEntityType(event.target.value)}
              placeholder="STAFF_USER, TEAM, VEHICLE, RESOURCE_ITEM…"
            />
          </label>
          <label className={`${styles.field} ${styles.fieldGrow}`}>
            <span>Action type</span>
            <input
              value={actionType}
              onChange={(event) => setActionType(event.target.value)}
              placeholder="CREATED, UPDATED, PASSWORD_RESET…"
            />
          </label>
          <label className={styles.field}>
            <span>Limit</span>
            <select
              value={limit}
              onChange={(event) => setLimit(Number(event.target.value))}
            >
              <option value={25}>25 rows</option>
              <option value={50}>50 rows</option>
              <option value={100}>100 rows</option>
            </select>
          </label>
          <button type="submit" className={styles.buttonSecondary} disabled={loading}>
            <ArrowClockwise size={15} aria-hidden="true" />
            Refresh
          </button>
        </form>

        {error ? (
          <div className={styles.emptyState} role="alert">
            <WarningCircle size={28} aria-hidden="true" />
            <h3>Audit log unavailable</h3>
            <p>{error}</p>
          </div>
        ) : loading && entries.length === 0 ? (
          <div className={styles.emptyState} role="status">
            <p>Loading administrative audit trail…</p>
          </div>
        ) : entries.length === 0 ? (
          <div className={styles.emptyState} role="status">
            <FileText size={28} aria-hidden="true" />
            <h3>No audit entries match filters</h3>
            <p>Administrative actions on staff, teams, vehicles, and stock appear here.</p>
          </div>
        ) : (
          <div className={styles.tableScroll} tabIndex={0}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Action</th>
                  <th scope="col">Entity</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Occurred</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => {
                  const selected = entry.auditId === selectedId;
                  return (
                    <tr
                      key={entry.auditId}
                      data-selected={selected}
                      onClick={() => setSelectedId(entry.auditId)}
                    >
                      <th scope="row">
                        <button
                          type="button"
                          className={styles.rowButton}
                          aria-pressed={selected}
                          onClick={() => setSelectedId(entry.auditId)}
                        >
                          <span className={styles.rowPrimary}>{humanizeCode(entry.actionType)}</span>
                          <span className={styles.rowSecondary}>Audit #{entry.auditId}</span>
                        </button>
                      </th>
                      <td>
                        {humanizeCode(entry.entityType)} #{entry.entityId}
                      </td>
                      <td>
                        {entry.actorDisplayName || entry.actorUsername || "System"}
                      </td>
                      <td>{formatDateTime(entry.occurredAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <aside className={styles.inspector} aria-label="Audit entry detail">
        {!selectedEntry ? (
          <section className={styles.card}>
            <div className={styles.emptyState}>
              <h3>Select an audit record</h3>
              <p>Choose an entry to inspect before/after values and correlation context.</p>
            </div>
          </section>
        ) : (
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>
                {selectedEntry.entityType} · {selectedEntry.actionType}
              </h2>
              <span className={styles.numeric}>#{selectedEntry.auditId}</span>
            </div>
            <dl className={styles.facts}>
              <div>
                <dt>Entity Reference</dt>
                <dd>
                  {selectedEntry.entityType} #{selectedEntry.entityId}
                </dd>
              </div>
              <div>
                <dt>Actor</dt>
                <dd>
                  {selectedEntry.actorDisplayName || selectedEntry.actorUsername || "System"}
                  {selectedEntry.actorUsername ? ` (@${selectedEntry.actorUsername})` : ""}
                </dd>
              </div>
              <div>
                <dt>Occurred At</dt>
                <dd>{formatDateTime(selectedEntry.occurredAt)}</dd>
              </div>
              <div>
                <dt>Correlation ID</dt>
                <dd>{selectedEntry.correlationId ?? "Unavailable"}</dd>
              </div>
            </dl>
            <div>
              <h3 style={{ fontSize: 12.5, marginBottom: 6, color: "var(--rc-text-muted)" }}>
                Previous values
              </h3>
              <pre className={styles.jsonBlock}>{formatJson(selectedEntry.oldValues)}</pre>
            </div>
            <div>
              <h3 style={{ fontSize: 12.5, marginBottom: 6, color: "var(--rc-text-muted)" }}>
                New values
              </h3>
              <pre className={styles.jsonBlock}>{formatJson(selectedEntry.newValues)}</pre>
            </div>
            <div>
              <h3 style={{ fontSize: 12.5, marginBottom: 6, color: "var(--rc-text-muted)" }}>
                Metadata
              </h3>
              <pre className={styles.jsonBlock}>{formatJson(selectedEntry.metadata)}</pre>
            </div>
          </section>
        )}
      </aside>
    </div>
  );
}
