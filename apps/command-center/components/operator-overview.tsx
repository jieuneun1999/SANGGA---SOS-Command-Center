"use client";

import {
  Broadcast,
  Clock,
  ShieldCheck,
  Truck,
  UsersThree,
  WarningCircle,
} from "@phosphor-icons/react";

import {
  deriveOperatorOverview,
  type OverviewAttentionItem,
  type OverviewAccess,
  type OverviewMetric,
} from "@/lib/operator-overview-model";

import { useOperations } from "./operations-provider";
import styles from "../app/page.module.css";

const UTC_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatOverviewTimestamp(value: string | null): string {
  if (!value) return "Time unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";

  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = UTC_MONTHS[date.getUTCMonth()];
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  return `${day} ${month} ${date.getUTCFullYear()}, ${hours}:${minutes} UTC`;
}

function MetricIcon({ metric }: { metric: OverviewMetric }) {
  const iconProps = { size: 20, weight: "bold" as const, "aria-hidden": true };
  switch (metric.key) {
    case "attention":
      return <WarningCircle {...iconProps} />;
    case "responding":
      return <Broadcast {...iconProps} />;
    case "capacity":
      return <UsersThree {...iconProps} />;
    case "critical":
      return <ShieldCheck {...iconProps} />;
    default: {
      const exhaustiveMetric: never = metric.key;
      return exhaustiveMetric;
    }
  }
}

function metricClassName(metric: OverviewMetric): string {
  return `${styles.overviewMetric} ${styles[`overviewMetric${capitalize(metric.tone)}`]}`;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function attentionKey(item: OverviewAttentionItem): string {
  return item.source === "operational"
    ? `incident-${item.incidentId}`
    : `alert-${item.alertId}`;
}

function attentionEmptyMessage(access: OverviewAccess): string {
  if (access === "ready") return "No active incidents are waiting for assignment.";
  if (access === "requires-auth") return "Received SOS reports appear here. Sign in for incident assignment detail.";
  if (access === "loading") return "Loading the latest attention signals.";
  return "Operational attention data is unavailable.";
}

function responseEmptyMessage(access: OverviewAccess): string {
  if (access === "ready") return "No active dispatches are in progress.";
  if (access === "requires-auth") return "Sign in to view active response assignments.";
  if (access === "loading") return "Loading active response assignments.";
  return "Operational response data is unavailable.";
}

function noticeCopy(access: OverviewAccess): string | null {
  switch (access) {
    case "requires-auth":
      return "Operational response and capacity figures require an operator session.";
    case "loading":
      return "Loading the latest operational snapshot.";
    case "unavailable":
      return "The operational snapshot is unavailable. Live Operations remains available.";
    default:
      return null;
  }
}

export function OperatorOverview() {
  const {
    state,
    operationalSnapshot,
    operatorSession,
    loading,
    operationalLoading,
    openLogin,
  } = useOperations();
  const model = deriveOperatorOverview({
    alerts: state.alerts,
    publicLoading: loading,
    snapshot: operationalSnapshot,
    authenticated: operatorSession !== null,
    operationalLoading,
  });
  const notice = noticeCopy(model.access);

  return (
    <section className={styles.overviewPage} aria-labelledby="overview-title">
      <header className={styles.overviewHeader}>
        <div>
          <p className={styles.overviewKicker}>Situation brief / Quezon City</p>
          <h1 id="overview-title" className={styles.overviewTitle}>
            Overview
          </h1>
          <p className={styles.overviewIntro}>
            A working summary of attention, response activity, and available capacity.
          </p>
        </div>
        <p className={styles.overviewUpdated}>
          <Clock size={15} weight="bold" aria-hidden="true" />
          Snapshot follows the current operations feed
        </p>
      </header>

      {notice ? (
        <div className={styles.overviewNotice}>
          <p role="status" aria-live="polite">
            {notice}
          </p>
          {model.access === "requires-auth" ? (
            <button
              className={styles.overviewAccessButton}
              type="button"
              onClick={openLogin}
            >
              Sign in to view
            </button>
          ) : null}
        </div>
      ) : null}

      <div className={styles.overviewMetrics} role="group" aria-label="Overview summary">
        {model.metrics.map((metric) => (
          <article className={metricClassName(metric)} key={metric.key}>
            <div className={styles.overviewMetricHeader}>
              <span className={styles.overviewMetricIcon} aria-hidden="true">
                <MetricIcon metric={metric} />
              </span>
              <span className={styles.overviewMetricLabel}>{metric.label}</span>
            </div>
            <strong className={styles.overviewMetricValue}>{metric.value}</strong>
            <span className={styles.overviewMetricDetail}>{metric.detail}</span>
          </article>
        ))}
      </div>

      <div className={styles.overviewGrid}>
        <section className={`${styles.overviewPanel} ${styles.overviewAttentionPanel}`} aria-labelledby="overview-attention-title">
          <div className={styles.overviewPanelHeader}>
            <div>
              <p className={styles.overviewSectionKicker}>Needs attention</p>
              <h2 id="overview-attention-title">Needs Attention</h2>
            </div>
            <span className={styles.overviewPanelCount}>{model.attention.length}</span>
          </div>
          {model.attention.length > 0 ? (
            <ul className={styles.overviewList}>
              {model.attention.map((item) => (
                <li className={styles.overviewAttentionItem} key={attentionKey(item)}>
                  <div className={styles.overviewAttentionTopline}>
                    <span className={styles.overviewReference}>{item.reference}</span>
                    <span className={styles.overviewPriority}>{item.priority}</span>
                  </div>
                  <strong>{item.title}</strong>
                  <span className={styles.overviewRowMeta}>
                    {item.status} · {item.reason} · {formatOverviewTimestamp(item.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.overviewEmptyState}>{attentionEmptyMessage(model.access)}</p>
          )}
        </section>

        <section className={`${styles.overviewPanel} ${styles.overviewResponsesPanel}`} aria-labelledby="overview-responses-title">
          <div className={styles.overviewPanelHeader}>
            <div>
              <p className={styles.overviewSectionKicker}>Dispatch activity</p>
              <h2 id="overview-responses-title">Active Responses</h2>
            </div>
            <span className={styles.overviewPanelCount}>{model.activeResponses.length}</span>
          </div>
          {model.activeResponses.length > 0 ? (
            <ul className={styles.overviewList}>
              {model.activeResponses.map((response) => (
                <li className={styles.overviewResponseItem} key={response.dispatchReference}>
                  <div className={styles.overviewResponseHeading}>
                    <div className={styles.overviewResponseIdentity}>
                      <span className={styles.overviewReference}>{response.incidentReference}</span>
                      <strong>{response.title}</strong>
                    </div>
                    <span className={styles.overviewStatus}>{response.status}</span>
                  </div>
                  <dl className={styles.overviewResponseDetails}>
                    <div>
                      <dt>Team</dt>
                      <dd>{response.team}</dd>
                    </div>
                    <div>
                      <dt>Unit</dt>
                      <dd>{response.unit}</dd>
                    </div>
                    <div>
                      <dt>Updated</dt>
                      <dd>{formatOverviewTimestamp(response.timestamp)}</dd>
                    </div>
                    <div>
                      <dt>ETA</dt>
                      <dd>{response.eta}</dd>
                    </div>
                  </dl>
                  <span className={styles.overviewDispatchReference}>
                    <Truck size={14} weight="bold" aria-hidden="true" />
                    {response.dispatchReference}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.overviewEmptyState}>{responseEmptyMessage(model.access)}</p>
          )}
        </section>

        <aside className={`${styles.overviewPanel} ${styles.overviewReadinessPanel}`} aria-labelledby="overview-readiness-title">
          <div className={styles.overviewPanelHeader}>
            <div>
              <p className={styles.overviewSectionKicker}>Available capacity</p>
              <h2 id="overview-readiness-title">Readiness</h2>
            </div>
            <UsersThree size={20} weight="bold" aria-hidden="true" />
          </div>
          {model.readiness.state === "ready" ? (
            <ul className={styles.overviewReadinessList}>
              {model.readiness.items.map((item) => (
                <li key={item.key}>
                  <div>
                    <strong>{item.label}</strong>
                    <span>{item.detail}</span>
                  </div>
                  <b>{item.value}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.overviewEmptyState}>{model.readiness.message}</p>
          )}
          <p className={styles.overviewReadinessNote}>
            Hospital capacity and stock thresholds are not shown without authoritative data.
          </p>
        </aside>
      </div>
    </section>
  );
}
