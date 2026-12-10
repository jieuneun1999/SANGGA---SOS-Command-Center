"use client";

import { WorkspaceLink as Link } from "./workspace-motion";
import { useState, type ReactNode } from "react";
import {
  ArrowClockwise, ArrowRight, CarProfile, ChartBar, ChartLineUp, CheckCircle,
  CaretRight, MapPin, Truck, UsersThree,
  WarningCircle, Warning,
  DownloadSimple,
} from "@phosphor-icons/react";

import { deriveOperatorOverview, type OverviewAccess, type OverviewMetricKey } from "@/lib/operator-overview-model";
import { mobileIncidentIcon } from "@/lib/mobile-incident-icons";
import { useOperations } from "./operations-provider";
import styles from "./operator-overview.module.css";
import { PriorityGlyph, StatusTag } from "./v4-tags";
import { compactReferences, emergencyTypeLabel } from "@/lib/display-format";

function timestamp(value: string | null): { time: string; date: string } {
  if (!value || !Number.isFinite(Date.parse(value))) return { time: "Time unavailable", date: "" };
  const date = new Date(value);
  return {
    time: new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" }).format(date),
    date: new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric" }).format(date),
  };
}

function RecordTime({ value }: { value: string | null }) {
  const formatted = timestamp(value);
  return <time className={styles.recordTime} dateTime={value || undefined}><span>{formatted.time}</span><small>{formatted.date}</small></time>;
}

function CategoryIcon({ category }: { category: string }) {
  const icon = mobileIncidentIcon(category);
  return <span className={styles.categoryIcon} data-category={category.toUpperCase()} style={{ color: icon.accent }} aria-hidden="true">
    <span className={styles.categoryGlyph} style={{ maskImage: `url(/icons/mobile-incidents/${icon.glyph}.svg)` }} />
  </span>;
}

const METRIC_ICONS = { attention: WarningCircle, responding: CarProfile, capacity: UsersThree, critical: Warning };
const METRIC_LABELS: Record<OverviewMetricKey, string> = {
  attention: "Needs Attention", responding: "Responding", capacity: "Available Response Capacity", critical: "Critical Incidents",
};

function SectionHeader({ id, title, description, icon, href, linkLabel = "View all" }: {
  id: string; title: string; description: string; icon: ReactNode; href: string; linkLabel?: string;
}) {
  return <header className={styles.panelHeader}>
    <span className={styles.sectionIcon} aria-hidden="true">{icon}</span>
    <div className={styles.sectionCopy}><h2 id={id}>{title}</h2><p>{description}</p></div>
    <Link className={styles.textLink} href={href}>{linkLabel}<ArrowRight size={16} aria-hidden="true" /></Link>
  </header>;
}

function emptyMessage(access: OverviewAccess, section: "attention" | "responses") {
  if (access === "loading") return "Loading the latest operational snapshot…";
  if (access === "unavailable") return "The operational snapshot is unavailable. Refresh to try again.";
  if (access === "requires-auth") return section === "attention"
    ? "Received SOS reports appear here. Sign in for incident assignment detail."
    : "Sign in to view active response assignments.";
  return section === "attention" ? "No active incidents are waiting for assignment." : "No active dispatches are in progress.";
}

export function OperatorOverview() {
  const { client, state, operationalSnapshot, operatorSession, loading, operationalLoading,
    openLogin, loadSnapshot, loadOperational, selectAlert, setFilter, error } = useOperations();
  const [refreshing, setRefreshing] = useState(false);
  const [backup, setBackup] = useState<{ busy: boolean; message: string | null; failed?: boolean }>({ busy: false, message: null });
  const isAdmin = operatorSession?.user.role === "ADMIN";
  const backupNow = async () => {
    setBackup({ busy: true, message: "Saving backup…" });
    try {
      const snapshot = await client.fetchBackupSnapshot();
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url; link.download = `sangga-backup-${stamp}.json`;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const tables = snapshot && typeof snapshot === "object" && "tables" in snapshot ? Object.values((snapshot as { tables: Record<string, { rowCount: number }> }).tables) : [];
      setBackup({ busy: false, message: `Backup saved: ${tables.length} tables, ${tables.reduce((n, t) => n + t.rowCount, 0)} rows.` });
    } catch (cause) {
      setBackup({ busy: false, failed: true, message: cause instanceof Error ? cause.message : "The backup could not be created." });
    }
  };
  const model = deriveOperatorOverview({ alerts: state.alerts, publicLoading: loading,
    snapshot: operationalSnapshot, authenticated: operatorSession !== null, operationalLoading });
  const notice = error || (model.access === "requires-auth" ? "Sign in to view operational response and capacity figures."
    : model.access === "loading" ? "Loading the latest operational snapshot."
      : model.access === "unavailable" ? "Operational data is unavailable. Live Operations remains available." : null);
  const readyItems = model.readiness.state === "ready" ? model.readiness.items : [];
  const busy = refreshing || loading || operationalLoading;
  const refresh = async () => {
    setRefreshing(true);
    try { await Promise.all([loadSnapshot(), ...(operatorSession ? [loadOperational()] : [])]); }
    finally { setRefreshing(false); }
  };

  return <section className={styles.page} aria-labelledby="overview-title">
    <section className={styles.summary} aria-label="Citywide situation summary">
      <header className={styles.pageHeader}>
        <span className={styles.sectionIcon} aria-hidden="true"><ChartLineUp size={28} /></span>
        <div className={styles.headingCopy}>
          <h1 id="overview-title">Citywide Situation Overview</h1>
          <p>Key operational status of reports, incidents, responses and resources across Quezon City.</p>
        </div>
        <span className={styles.feedNote}>Current operations feed</span>
        <button className={styles.refresh} type="button" onClick={refresh} disabled={busy} aria-busy={refreshing}>
          <ArrowClockwise size={18} aria-hidden="true" />{refreshing ? "Refreshing…" : "Refresh"}
        </button>
        {isAdmin && <button className={styles.refresh} type="button" onClick={() => void backupNow()} disabled={backup.busy} aria-busy={backup.busy} title="Download a snapshot of all operational data (passwords excluded)">
          <DownloadSimple size={18} aria-hidden="true" />{backup.busy ? "Backing up…" : "Back up now"}
        </button>}
        {backup.message && <span className={styles.feedNote} role={backup.failed ? "alert" : "status"} style={backup.failed ? { color: "var(--rc-danger-bright)" } : undefined}>{backup.message}</span>}
      </header>
      <div className={styles.metrics} role="group" aria-label="Overview summary">
        {model.metrics.map(metric => {
          const Icon = METRIC_ICONS[metric.key];
          return <article className={styles.metric} key={metric.key} data-tone={metric.key} data-availability={metric.availability}>
            <span className={styles.metricIcon} aria-hidden="true"><Icon size={34} weight="bold" /></span>
            <div className={styles.metricCopy}>
              <h2>{METRIC_LABELS[metric.key]}</h2>
              {metric.key === "capacity" && model.readiness.state === "ready" ? <dl className={styles.capacityValues}>
                {readyItems.slice(0, 2).map(item => <div key={item.key}><dt>{item.key === "teams" ? "Response teams ready" : "Responder units ready"}</dt><dd>{item.value}</dd></div>)}
              </dl> : <><strong className={styles.metricValue}>{metric.value}</strong><p>{metric.detail}</p></>}
              {metric.key === "attention" && model.access === "ready" ? <p className={styles.metricSubline}>{model.attention.filter(item => item.source === "public").length} reports · {model.attention.filter(item => item.source === "operational").length} incidents</p> : null}
            </div>
          </article>;
        })}
      </div>
    </section>

    {notice ? <div className={styles.notice} role="status"><p>{notice}</p>{model.access === "requires-auth" ? <button type="button" onClick={openLogin}>Sign in to view<ArrowRight size={16} aria-hidden="true" /></button> : null}</div> : null}

    <div className={styles.operationalGrid}>
      <section className={`${styles.panel} ${styles.attentionPanel}`} aria-labelledby="overview-attention-title">
        <SectionHeader id="overview-attention-title" title="Needs Attention" description="Reports and incidents that require operator review or assignment." icon={<WarningCircle size={31} weight="bold" />} href="/" linkLabel="View reports" />
        {model.attention.length ? <ul className={styles.list} aria-label="Needs Attention records" tabIndex={0}>
          {model.attention.map(item => <li key={item.source === "public" ? `report-${item.alertId}` : `incident-${item.incidentId}`}>
            <Link className={styles.attentionRow} href={item.source === "public" ? "/" : "/incidents"}
              onClick={item.source === "public" ? () => { setFilter("ALL"); selectAlert(item.alertId); } : undefined}>
              <CategoryIcon category={item.category} />
              <div className={styles.recordIdentity}><small>{item.source === "public" ? "Report" : "Incident"}</small><span title={item.reference}>{compactReferences(item.reference)}</span></div>
              <div className={styles.recordContent}><strong>{item.source === "public" ? emergencyTypeLabel(item.category) : compactReferences(item.title)}</strong><span className={styles.location}><MapPin size={13} aria-hidden="true" />{item.location}</span><span className={styles.attentionReason}>{item.reason}</span></div>
              <RecordTime value={item.timestamp} />
              <span className={styles.status} data-tone={item.source === "public" ? "received" : item.priority.toLowerCase()}>
                {item.source === "public" ? null : <PriorityGlyph code={item.priority} label={item.priority.replaceAll("_", " ")} />}
                <StatusTag code={item.status} label={item.status.replaceAll("_", " ")} />
              </span>
              <CaretRight className={styles.rowArrow} size={17} aria-hidden="true" />
            </Link>
          </li>)}
        </ul> : <div className={styles.empty}><CheckCircle size={28} aria-hidden="true" /><p>{emptyMessage(model.access, "attention")}</p></div>}
      </section>

      <section className={styles.panel} aria-labelledby="overview-responses-title">
        <SectionHeader id="overview-responses-title" title="Active Responses" description="Current dispatches and their confirmed assignment status." icon={<CarProfile size={31} />} href="/dispatches" />
        {model.activeResponses.length ? <ul className={styles.list} aria-label="Active Response records" tabIndex={0}>
          {model.activeResponses.map(response => <li key={response.dispatchReference}>
            <Link className={styles.responseRow} href="/dispatches">
              <CategoryIcon category={response.category} />
              <div className={styles.recordIdentity}><span title={response.incidentReference}>{compactReferences(response.incidentReference)}</span><small title={response.dispatchReference}>{compactReferences(response.dispatchReference)}</small></div>
              <div className={styles.recordContent}><strong>{compactReferences(response.title)}</strong><span className={styles.location}><MapPin size={13} aria-hidden="true" />{response.location}</span><span className={styles.assignment}>{response.team} · {response.unit}</span></div>
              <div className={styles.responseState}><span className={styles.status} data-tone="response">{response.status}</span><RecordTime value={response.timestamp} /></div>
              <CaretRight className={styles.rowArrow} size={17} aria-hidden="true" />
            </Link>
          </li>)}
        </ul> : <div className={styles.empty}><CarProfile size={28} aria-hidden="true" /><p>{emptyMessage(model.access, "responses")}</p></div>}
      </section>
    </div>

    <section className={`${styles.panel} ${styles.readiness}`} aria-labelledby="overview-readiness-title">
      <SectionHeader id="overview-readiness-title" title="Operational Readiness" description="Current availability within the listed response resources." icon={<ChartBar size={29} />} href="/resources" linkLabel="View resources" />
      {model.readiness.state === "ready" ? <ul className={styles.readinessList}>
        {model.readiness.items.map(item => {
          const Icon = item.key === "vehicles" ? Truck : UsersThree;
          return <li key={item.key}><span className={styles.readinessIcon} aria-hidden="true"><Icon size={28} weight="fill" /></span>
            <div className={styles.readinessContent}><div className={styles.readinessLabel}><span>{item.key === "teams" ? "Response Teams" : item.key === "responders" ? "Responder Units" : "Vehicles"}</span><strong>{item.value} <small>/ {item.total} listed</small></strong></div>
              {item.total > 0 ? <meter aria-label={`${item.label} out of listed resources`} min={0} max={item.total} value={Number(item.value)} /> : <div className={styles.emptyTrack} />}
              <p>{item.value} ready · {item.detail}</p>
            </div>
          </li>;
        })}
      </ul> : <p className={styles.readinessMessage}>{model.readiness.message}</p>}
    </section>
  </section>;
}
