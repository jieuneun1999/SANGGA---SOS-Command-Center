import type { ReactNode } from "react";
import { ClockCounterClockwise, FileText, Info, LinkSimple, ShieldCheck, Truck } from "@phosphor-icons/react";
import type { OperationalSnapshot } from "../lib/operational-types";
import { getAuditTimelineEntries, orderHistoryTimeline, formatHistoryTimestamp, type HistoryDetailInput, type HistoryDispatchRecord, type HistoryIncidentRecord, type HistoryRecord, type HistoryTimelineEntry } from "../lib/history-workspace-model";
import { MOBILE_INCIDENT_ICONS, mobileIncidentIcon } from "../lib/mobile-incident-icons";
import styles from "./history-workspace.module.css";
import { StatusTag } from "./v4-tags";
import { compactReferences, emergencyTypeLabel } from "../lib/display-format";

export function historyHumanize(value: string | null | undefined): string {
  return value?.trim().toLowerCase().replace(/_/g, " ").replace(/\b\w/g, character => character.toUpperCase()) || "Not recorded";
}
export function historyRecordTitle(record: HistoryRecord): string {
  if (record.kind === "event") return emergencyTypeLabel(record.emergencyType);
  if (record.kind === "incident") return compactReferences(record.title);
  if (record.kind === "dispatch") return compactReferences(record.incidentReference);
  return record.actionType;
}
export function historyRecordStatus(record: HistoryRecord): string | null { return record.kind === "event" ? record.status : record.statusCode; }
export function historyRecordType(record: HistoryRecord, snapshot?: OperationalSnapshot | null): string {
  if (record.kind === "event") return record.emergencyType;
  if (record.kind === "incident") return record.incidentTypeCode;
  if (record.kind === "dispatch") {
    const dispatch = snapshot?.dispatches.find(item => item.dispatchId === record.dispatchId);
    return snapshot?.incidents.find(item => item.incidentId === dispatch?.incidentId)?.incidentTypeCode ?? "OTHER";
  }
  return "OTHER";
}
function typeLabel(value: string): string {
  const icon = mobileIncidentIcon(value);
  return icon === MOBILE_INCIDENT_ICONS.OTHER && value.toUpperCase() !== "OTHER" ? historyHumanize(value) : icon.label;
}
export function HistoryCategoryMark({ type, audit = false, large = false }: { type: string; audit?: boolean; large?: boolean }) {
  const icon = mobileIncidentIcon(type);
  return <span className={styles.categoryMark} data-large={large} style={{ color: audit ? "#69bdff" : icon.accent }} aria-hidden="true">
    {audit ? <ShieldCheck size={large ? 30 : 19} /> : <span style={{ maskImage: `url(/icons/mobile-incidents/${icon.glyph}.svg)` }} />}
  </span>;
}
export function HistoryBadge({ value }: { value: string | null }) {
  const code = value?.toUpperCase();
  const tone = ["CLOSED", "RESOLVED", "COMPLETED", "VERIFIED"].includes(code || "") ? "success" : code === "CANCELLED" ? "muted" : "info";
  return <StatusTag className={styles.badge} code={value} tone={tone} label={historyHumanize(value)} />;
}
export function HistoryTime({ value }: { value: string | null }) {
  return <time className={styles.time} dateTime={value && Number.isFinite(Date.parse(value)) ? value : undefined} title={formatHistoryTimestamp(value)}>
    <span>{formatHistoryTimestamp(value, "date")}</span><small>{value ? formatHistoryTimestamp(value, "time") : ""}</small>
  </time>;
}
function Section({ title, icon = <FileText size={16} />, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return <section className={styles.detailSection} aria-label={title}><h3>{icon}{title}</h3>{children}</section>;
}
function Fact({ label, value }: { label: string; value: ReactNode }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>;
}
function coordinates(value: { latitude: number | null; longitude: number | null }): string {
  return value.latitude !== null && value.longitude !== null && Number.isFinite(value.latitude) && Number.isFinite(value.longitude) && Math.abs(value.latitude) <= 90 && Math.abs(value.longitude) <= 180 ? `${value.latitude.toFixed(5)}, ${value.longitude.toFixed(5)}` : "Location unavailable";
}
function HistoryTimeline({ entries, audit = false }: { entries: readonly HistoryTimelineEntry[]; audit?: boolean }) {
  const ordered = orderHistoryTimeline(entries);
  return <Section title={audit ? "Returned Audit Timeline" : "Event Timeline"} icon={<ClockCounterClockwise size={16} />}>
    {ordered.length === 0 ? <p className={styles.emptyText}>No timeline entries were returned for this record.</p> : <>
      <p className={styles.timelineOrder}>Returned events · Oldest first · PHT</p>
      <ol className={styles.timeline} aria-label="Returned record timeline">{ordered.map(entry => <li key={`${entry.eventType}:${entry.eventId}`}>
        <HistoryTime value={entry.occurredAt} />
        <div><strong>{historyHumanize(entry.actionType)}</strong><span className={styles.timelineMeta}>{historyHumanize(entry.eventType)} · {entry.actorUsername?.trim() || "Actor not recorded"}</span>
          {(entry.priorStatusCode || entry.statusCode) && <span className={styles.timelineMeta}>{entry.priorStatusCode ? `${historyHumanize(entry.priorStatusCode)} → ` : ""}{historyHumanize(entry.statusCode)}</span>}
          {(entry.reason || entry.correlationId) && <details className={styles.timelineContext}><summary title={entry.reason || "Correlation details"}>{entry.reason || "Correlation details"}</summary>{entry.reason && <p>{entry.reason}</p>}{entry.correlationId && <small className={styles.correlation}>Correlation: {entry.correlationId}</small>}</details>}
        </div>
      </li>)}</ol>
    </>}
  </Section>;
}

export function HistoryRecordInspector({ record, detail, source, snapshot }: {
  record: HistoryRecord | null; detail: HistoryDetailInput | null;
  source: HistoryIncidentRecord | HistoryDispatchRecord | null; snapshot: OperationalSnapshot | null;
}) {
  if (!record) return <div className={styles.state}><FileText size={30} aria-hidden="true" /><h3>No record selected</h3><p>Select a returned record to inspect its facts and recorded timeline.</p></div>;
  const reference = record.kind === "audit" ? record.recordReference : record.reference;
  const incident = record.kind === "incident" && detail?.kind === "incident" && detail.detail.incidentId === record.incidentId ? detail.detail : null;
  const dispatch = record.kind === "dispatch" && detail?.kind === "dispatch" && detail.detail.dispatchId === record.dispatchId ? detail.detail : null;
  const linkedDispatches = record.kind === "incident" ? snapshot?.dispatches.filter(item => item.incidentId === record.incidentId) ?? [] : [];
  const title = record.kind === "audit" ? historyHumanize(record.actionType) : historyRecordTitle(record);
  return <div className={styles.detailBody} key={record.key}>
    <div className={styles.identity}>
      <HistoryCategoryMark type={historyRecordType(record, snapshot)} audit={record.kind === "audit"} large />
      <div><strong className={styles.identityReference} title={reference}>{compactReferences(reference)}</strong><h3>{title}</h3><p>{record.kind === "incident" ? typeLabel(record.incidentTypeCode) : record.kind === "dispatch" ? "Terminal dispatch" : record.kind === "audit" ? `Audit event #${record.eventId}` : "Returned SOS event"}</p></div>
      <div className={styles.identityStatus}><HistoryBadge value={historyRecordStatus(record)} /><HistoryTime value={record.timestamp} /></div>
    </div>
    {record.kind === "event" && <>
      <Section title="Event Information"><dl className={styles.facts}>
        <Fact label="Reference" value={compactReferences(reference)} /><Fact label="Emergency type" value={emergencyTypeLabel(record.emergencyType)} />
        <Fact label="People reported" value={record.peopleCount ?? "Not recorded"} /><Fact label="Reported at" value={formatHistoryTimestamp(record.reportedAt)} /><Fact label="Received at" value={formatHistoryTimestamp(record.receivedAt)} />
        <Fact label="Barangay" value={record.barangayDisplayName ?? "Not recorded"} /><Fact label="District" value={record.districtNo ?? "Not recorded"} /><Fact label="Coordinates" value={coordinates(record.coordinates)} />
      </dl><p className={styles.description}>{record.description || "No description recorded."}</p></Section>
      <p className={styles.provenance}><Info size={16} aria-hidden="true" />Event History reflects the current public SOS snapshot, not a complete long-range log.</p>
    </>}
    {record.kind === "incident" && <>
      <Section title="Incident Information"><dl className={styles.facts}>
        <Fact label="Reference" value={compactReferences(reference)} /><Fact label="Incident type" value={typeLabel(incident?.incidentTypeCode ?? record.incidentTypeCode)} />
        <Fact label="Terminal status" value={historyHumanize(incident?.statusCode ?? record.statusCode)} /><Fact label="Priority" value={historyHumanize(incident?.priorityCode ?? record.priorityCode)} />
        <Fact label="Linked SOS reports" value={incident?.linkedReports.length ?? record.linkedReportCount} /><Fact label="Last status change" value={formatHistoryTimestamp(incident?.latestStatusChangeAt ?? record.timestamp)} />
        {incident && <Fact label="Coordinates" value={coordinates(incident.coordinates)} />}
      </dl><p className={styles.description}>{incident?.summary || record.summary || "No summary recorded."}</p></Section>
      {(incident?.linkedReports.length || linkedDispatches.length) ? <Section title="Related Records" icon={<LinkSimple size={16} />}>
        <ul className={styles.relationships}>{incident?.linkedReports.map(report => <li key={`sos:${report.sosReportId}`}><FileText size={20} aria-hidden="true" /><div><strong>{compactReferences(report.sosReference)}</strong><small>{typeLabel(report.emergencyType)} · Linked SOS report</small></div><HistoryBadge value={report.statusCode} /></li>)}
          {linkedDispatches.map(item => <li key={`dispatch:${item.dispatchId}`}><Truck size={20} aria-hidden="true" /><div><strong>{compactReferences(item.dispatchReference)}</strong><small>{item.teamCode ?? "Unassigned"} · Returned dispatch</small></div><HistoryBadge value={item.statusCode} /></li>)}
        </ul></Section> : null}
      {incident && <HistoryTimeline entries={incident.timeline} />}
      <p className={styles.provenance}><Info size={16} aria-hidden="true" />Terminal incident summary and selected-record detail. Related records are limited to returned data.</p>
    </>}
    {record.kind === "dispatch" && <>
      <Section title="Dispatch Information" icon={<Truck size={16} />}><dl className={styles.facts}>
        <Fact label="Reference" value={compactReferences(reference)} /><Fact label="Linked incident" value={dispatch?.incidentReference ?? record.incidentReference} />
        <Fact label="Terminal status" value={historyHumanize(dispatch?.statusCode ?? record.statusCode)} /><Fact label="Assigned team" value={dispatch?.teamCode ?? record.teamCode ?? "Unassigned"} />
        <Fact label="Responder / unit" value={dispatch?.responderCode ?? record.responderCode ?? "Unassigned"} /><Fact label="Vehicle" value={dispatch?.vehicleCode ?? record.vehicleCode ?? "Unassigned"} />
        <Fact label="Requested" value={formatHistoryTimestamp(dispatch?.requestedAt ?? record.requestedAt)} /><Fact label="Updated" value={formatHistoryTimestamp(dispatch?.updatedAt ?? record.updatedAt)} />
        {dispatch && <Fact label="Returned allocations" value={dispatch.resourceAllocations.length} />}
      </dl></Section>
      {dispatch && dispatch.resourceAllocations.length > 0 && <Section title="Resource Allocations"><ul className={styles.allocations}>{dispatch.resourceAllocations.map(allocation => {
        const inventory = snapshot?.inventory.find(item => item.inventoryId === allocation.inventoryId);
        return <li key={allocation.allocationId}><div><strong>{inventory?.resourceName ?? `Inventory #${allocation.inventoryId}`}</strong><small>{inventory?.resourceCode ?? "Name not returned"}</small></div><span>{allocation.quantityReserved} reserved · {allocation.quantityIssued} issued</span><HistoryBadge value={allocation.statusCode} /></li>;
      })}</ul></Section>}
      {dispatch && <HistoryTimeline entries={dispatch.timeline} />}
      <p className={styles.provenance}><Info size={16} aria-hidden="true" />Returned terminal dispatch detail. Allocations are recorded quantities, not a complete resource-movement history.</p>
    </>}
    {record.kind === "audit" && <>
      <Section title="Audit Information" icon={<ShieldCheck size={16} />}><dl className={styles.facts}>
        <Fact label="Source record" value={record.recordReference} /><Fact label="Recorded action" value={historyHumanize(record.actionType)} />
        <Fact label="Recorded actor" value={record.actorUsername?.trim() || "Actor not recorded"} /><Fact label="Occurred at" value={formatHistoryTimestamp(record.occurredAt)} />
        <Fact label="Prior status" value={historyHumanize(record.priorStatusCode)} /><Fact label="Resulting status" value={historyHumanize(record.statusCode)} /><Fact label="Correlation ID" value={record.correlationId || "Not recorded"} />
      </dl><p className={styles.description}>{record.reason || "No reason recorded."}</p></Section>
      {detail && source && <HistoryTimeline entries={getAuditTimelineEntries(detail)} audit />}
      <p className={styles.provenance}><Info size={16} aria-hidden="true" />Audit entries are limited to the selected record and its returned timeline. This is not a global audit ledger.</p>
    </>}
  </div>;
}
