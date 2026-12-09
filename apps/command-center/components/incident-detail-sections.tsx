import type { ReactNode } from "react";
import { ArrowRight, CaretDown, Check, Clock, FileText, Gear, LinkSimple, MapPin, Path, Truck, WarningCircle } from "@phosphor-icons/react";
import type { OperationalIncidentDetail } from "../lib/operational-types";
import { buildIncidentDetailPeopleAffected, formatIncidentTimestamp, humanizeIncidentCode, incidentCoordinates, type IncidentLifecycleStep, type IncidentUnitProjection } from "../lib/incidents-workspace-model";
import { MOBILE_INCIDENT_ICONS, mobileIncidentIcon } from "../lib/mobile-incident-icons";
import { IncidentMapPreview } from "./incident-map-preview";
import styles from "./incidents-workspace.module.css";
import { PriorityGlyph, StatusTag } from "./v4-tags";
import { compactReferences } from "../lib/display-format";

export function incidentTypeLabel(type: string) {
  const icon = mobileIncidentIcon(type);
  return icon === MOBILE_INCIDENT_ICONS.OTHER && type.toUpperCase() !== "OTHER" ? humanizeIncidentCode(type) : icon.label;
}

export function IncidentCategoryMark({ type, large = false }: { type: string; large?: boolean }) {
  const icon = mobileIncidentIcon(type);
  return <span className={`${styles.categoryMark} ${large ? styles.categoryMarkLarge : ""}`} style={{ color: icon.accent }} aria-hidden="true">
    <span style={{ maskImage: `url(/icons/mobile-incidents/${icon.glyph}.svg)` }} />
  </span>;
}

export function IncidentBadge({ value, priority = false }: { value: string | null; priority?: boolean }) {
  return priority
    ? <PriorityGlyph className={styles.badge} code={value} label={humanizeIncidentCode(value)} />
    : <StatusTag className={styles.badge} code={value} label={humanizeIncidentCode(value)} />;
}

export function IncidentRecordTime({ value }: { value: string | null }) {
  return <time className={styles.recordTime} dateTime={value || undefined} title={formatIncidentTimestamp(value)}>
    <span>{formatIncidentTimestamp(value, "time")}</span><small>{value ? formatIncidentTimestamp(value, "date") : ""}</small>
  </time>;
}

export function IncidentSection({ title, icon, children, action, className = "" }: { title: string; icon: ReactNode; children: ReactNode; action?: ReactNode; className?: string }) {
  return <section className={`${styles.section} ${className}`} aria-label={title}>
    <header className={styles.sectionHeader}><span className={styles.sectionIcon} aria-hidden="true">{icon}</span><h3>{title}</h3>{action}</header>
    {children}
  </section>;
}

export function IncidentOverview({ detail, lifecycle, onShowReports }: {
  detail: OperationalIncidentDetail; lifecycle: readonly IncidentLifecycleStep[]; onShowReports: () => void;
}) {
  const people = buildIncidentDetailPeopleAffected(detail);
  return <div className={styles.overviewGrid}>
      <IncidentSection className={styles.overviewFacts} title="Incident Details" icon={<FileText size={19} />}>
        <dl className={styles.facts}>
          <div><dt>Incident type</dt><dd>{incidentTypeLabel(detail.incidentTypeCode)}</dd></div>
          <div><dt>Current status</dt><dd><IncidentBadge value={detail.statusCode} /></dd></div>
          <div><dt>Priority</dt><dd><IncidentBadge value={detail.priorityCode} priority /></dd></div>
          <div><dt>People reported</dt><dd>{people === null ? "Not recorded" : people}<small>Recorded counts may overlap.</small></dd></div>
          <div><dt>Linked SOS reports</dt><dd>{detail.linkedReports.length} report{detail.linkedReports.length === 1 ? "" : "s"}</dd></div>
        </dl>
      </IncidentSection>
      <IncidentSection className={styles.overviewSummary} title="Incident Summary" icon={<FileText size={19} />}>
        <p key={detail.incidentId} className={styles.summary} role="region" aria-label="Incident summary text" tabIndex={0}>{detail.summary?.trim() || "No summary recorded for this incident."}</p>
      </IncidentSection>
      <IncidentSection className={styles.overviewLifecycle} title="Incident Lifecycle" icon={<Path size={19} />}>
        <ol className={styles.lifecycle}>
          {lifecycle.map(step => {
            const recorded = detail.timeline.find(event => event.eventType === "STATUS" && event.statusCode === step.code && event.occurredAt)?.occurredAt;
            const timestamp = recorded || (step.state === "current" ? detail.latestStatusChangeAt : null);
            return <li key={step.code} data-state={step.state} aria-current={step.state === "current" ? "step" : undefined}>
              <span className={styles.lifecyclePoint} aria-hidden="true">{step.state === "complete" ? <Check size={13} weight="bold" /> : null}</span>
              <strong>{step.label}</strong><small>{timestamp ? formatIncidentTimestamp(timestamp, "time") : step.state === "upcoming" ? "Awaiting" : "Not recorded"}</small>
              {timestamp && <small>{formatIncidentTimestamp(timestamp, "date")}</small>}
            </li>;
          })}
        </ol>
      </IncidentSection>
      <IncidentSection className={styles.overviewLocation} title="Incident Location" icon={<MapPin size={19} />}>
        <IncidentMapPreview incident={detail} />
        <div className={styles.locationFooter}><MapPin size={21} aria-hidden="true" /><div><strong>Recorded incident location</strong><span>{incidentCoordinates(detail)}</span></div></div>
      </IncidentSection>
      <IncidentSection className={styles.overviewReports} title={`Linked SOS Reports (${detail.linkedReports.length})`} icon={<LinkSimple size={19} />}
        action={<button className={styles.textButton} type="button" onClick={onShowReports}>View all <ArrowRight size={15} aria-hidden="true" /></button>}>
        {detail.linkedReports.length ? <ul className={styles.reportSummary}>
          {detail.linkedReports.slice(0, 2).map(report => <li key={report.sosReportId}><span className={styles.sosMark} aria-hidden="true">SOS</span>
            <div><strong title={report.sosReference}>{compactReferences(report.sosReference)}</strong><small>{humanizeIncidentCode(report.linkType)} report</small></div>
            <IncidentRecordTime value={report.receivedAt || report.reportedAt} />
          </li>)}
        </ul> : <p className={styles.empty}>No linked SOS reports returned for this incident.</p>}
      </IncidentSection>
  </div>;
}

export function IncidentTimeline({ detail }: { detail: OperationalIncidentDetail }) {
  return <IncidentSection title="Incident Timeline" icon={<Clock size={19} />}>
    {detail.timeline.length ? <ol className={styles.timeline}>{detail.timeline.map(event => <li key={event.eventId} data-event-type={event.eventType}>
      <span className={styles.timelinePoint} aria-hidden="true">{event.eventType === "STATUS" ? <Path size={15} /> : <FileText size={15} />}</span>
      <div className={styles.timelineEvent}><div className={styles.timelineHeading}><h4>{humanizeIncidentCode(event.actionType)}</h4><time dateTime={event.occurredAt || undefined}>{formatIncidentTimestamp(event.occurredAt)}</time></div>
        {event.eventType === "STATUS" && event.statusCode ? <p className={styles.statusTransition}>{event.priorStatusCode ? `${humanizeIncidentCode(event.priorStatusCode)} → ` : ""}{humanizeIncidentCode(event.statusCode)}</p> : null}
        <p className={styles.muted}>{event.actorUsername ? `Operator ${event.actorUsername}` : event.actorUserId !== null ? `Operator #${event.actorUserId}` : "Actor not recorded"}</p>
        {event.reason?.trim() ? <p className={styles.eventReason}>{event.reason}</p> : null}
      </div>
    </li>)}</ol> : <p className={styles.empty}>No timeline events returned for this incident.</p>}
  </IncidentSection>;
}

export function IncidentUnits({ units }: { units: readonly IncidentUnitProjection[] }) {
  return <IncidentSection title="Associated Response Units" icon={<Truck size={19} />}>
    <p className={styles.sectionNote}>Assignments recorded in related dispatches. Dispatch changes remain in Dispatches.</p>
    {units.length ? <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Incident unit assignments">
      <table className={styles.unitsTable}><caption className={styles.srOnly}>Incident units</caption><thead><tr><th scope="col">Dispatch reference</th><th scope="col">Team / unit</th><th scope="col">Vehicle</th><th scope="col">Current status</th><th scope="col">Last updated</th></tr></thead>
        <tbody>{units.map(unit => <tr key={unit.dispatchId}><th scope="row">{compactReferences(unit.dispatchReference)}</th><td><strong>{unit.team}</strong><small>{unit.unit}</small></td><td>{unit.vehicle}</td><td><IncidentBadge value={unit.status.replaceAll(" ", "_")} /></td><td>{formatIncidentTimestamp(unit.updatedAt)}</td></tr>)}</tbody>
      </table>
    </div> : <p className={styles.empty}>No dispatch assignments for this incident.</p>}
  </IncidentSection>;
}

export function IncidentReports({ detail }: { detail: OperationalIncidentDetail }) {
  return <IncidentSection title={`Linked SOS Reports (${detail.linkedReports.length})`} icon={<LinkSimple size={19} />}>
    {detail.linkedReports.length ? <div className={styles.reports}>{detail.linkedReports.map(report => <details key={report.sosReportId}>
      <summary><IncidentCategoryMark type={report.emergencyType} /><div className={styles.reportIdentity}><strong>{compactReferences(report.sosReference)}</strong><small>{incidentTypeLabel(report.emergencyType)} · {humanizeIncidentCode(report.linkType)}</small></div><IncidentBadge value={report.statusCode} /><IncidentRecordTime value={report.reportedAt || report.receivedAt} /><CaretDown className={styles.reportChevron} size={17} aria-hidden="true" /></summary>
      <div className={styles.reportDetails}><p>{report.description?.trim() || "No description recorded."}</p>
        <dl className={styles.facts}>
          <div><dt>People reported</dt><dd>{report.peopleCount ?? "Not recorded"}</dd></div>
          <div><dt>Reported</dt><dd>{formatIncidentTimestamp(report.reportedAt)}</dd></div>
          <div><dt>Received</dt><dd>{formatIncidentTimestamp(report.receivedAt)}</dd></div>
          <div><dt>Location</dt><dd>{incidentCoordinates({ ...detail, coordinates: report.coordinates })}</dd></div>
          <div><dt>Link relationship</dt><dd>{humanizeIncidentCode(report.linkType)}</dd></div>
        </dl>
      </div>
    </details>)}</div> : <p className={styles.empty}>No linked SOS reports returned for this incident.</p>}
  </IncidentSection>;
}

export function IncidentControlsHeading() {
  return <header className={styles.sectionHeader}><span className={styles.sectionIcon} aria-hidden="true"><Gear size={19} /></span><h3 id="incident-actions-title">Incident Controls</h3></header>;
}

export function IncidentNotice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <p className={error ? styles.error : styles.notice} role={error ? "alert" : "status"}><WarningCircle size={18} aria-hidden="true" />{children}</p>;
}
