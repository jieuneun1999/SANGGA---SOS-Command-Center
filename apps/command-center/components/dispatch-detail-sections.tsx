import type { ReactNode } from "react";
import { ArrowRight, Check, Cube, FileText, LinkSimple, Path, Truck, Users } from "@phosphor-icons/react";
import type { OperationalDispatchDetail, OperationalIncident, OperationalSnapshot } from "../lib/operational-types";
import { buildDispatchLifecycle, buildDispatchProjection, dispatchStepTimestamp, humanizeDispatchCode, type DispatchAction } from "../lib/dispatches-workspace-model";
import { formatIncidentTimestamp, humanizeIncidentCode } from "../lib/incidents-workspace-model";
import { MOBILE_INCIDENT_ICONS, mobileIncidentIcon } from "../lib/mobile-incident-icons";
import { WorkspaceLink as Link } from "./workspace-motion";
import styles from "./dispatches-workspace.module.css";
import { PriorityGlyph, StatusTag } from "./v4-tags";
import { compactReferences } from "../lib/display-format";

export function DispatchCategory({ type, large = false }: { type: string; large?: boolean }) {
  const icon = mobileIncidentIcon(type);
  return <span className={`${styles.category} ${large ? styles.categoryLarge : ""}`} style={{ color: icon.accent }} aria-hidden="true"><span style={{ maskImage: `url(/icons/mobile-incidents/${icon.glyph}.svg)` }} /></span>;
}

export function dispatchTypeLabel(type: string) {
  const icon = mobileIncidentIcon(type);
  return icon === MOBILE_INCIDENT_ICONS.OTHER && type.toUpperCase() !== "OTHER" ? humanizeIncidentCode(type) : icon.label;
}

export function DispatchBadge({ code }: { code: string }) {
  return <StatusTag className={styles.badge} code={code} label={humanizeDispatchCode(code)} />;
}

export function DispatchTime({ value }: { value: string | null }) {
  return <time className={styles.time} dateTime={value || undefined} title={formatIncidentTimestamp(value)}><span>{formatIncidentTimestamp(value, "time")}</span>{value && <small>{formatIncidentTimestamp(value, "date")}</small>}</time>;
}

export function DispatchSection({ title, icon, description, action, children, className = "" }: { title: string; icon: ReactNode; description?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`${styles.section} ${className}`} aria-label={title}><header className={styles.sectionHeader}><span className={styles.sectionIcon} aria-hidden="true">{icon}</span><div><h3>{title}</h3>{description && <p>{description}</p>}</div>{action}</header>{children}</section>;
}

export function AssignedResponse({ detail, snapshot, incident }: { detail: OperationalDispatchDetail; snapshot: OperationalSnapshot; incident?: OperationalIncident }) {
  const projection = buildDispatchProjection(detail);
  const team = snapshot.teams.find(item => item.teamId === detail.teamId);
  const responder = snapshot.responders.find(item => item.responderId === detail.responderId);
  const vehicle = snapshot.vehicles.find(item => item.vehicleId === detail.vehicleId);
  const fields = [
    { label: "Team", icon: <Users size={22} />, value: team?.teamName || projection.team, context: team?.teamCode },
    { label: "Responder / unit", icon: <Users size={22} />, value: responder?.displayName || projection.unit, context: responder?.responderCode },
    { label: "Vehicle", icon: <Truck size={22} />, value: vehicle?.vehicleCode || projection.vehicle, context: vehicle?.vehicleType },
    { label: "Dispatch type", icon: <FileText size={22} />, value: incident ? dispatchTypeLabel(incident.incidentTypeCode) : "Not recorded", context: null },
  ];
  return <DispatchSection title="Assigned Response" icon={<Users size={21} />} description="Team and assets assigned to this dispatch." className={styles.assignment}><dl className={styles.facts}>{fields.map(field => <div key={field.label}><dt>{field.label}</dt><dd><span className={styles.factIcon} aria-hidden="true">{field.icon}</span><span><strong>{field.value}</strong>{field.context && <small>{field.context}</small>}</span></dd></div>)}</dl></DispatchSection>;
}

export function DispatchLifecycle({ detail, nextAction = null, busy = false, onAdvance }: { detail: OperationalDispatchDetail; nextAction?: DispatchAction; busy?: boolean; onAdvance?: () => void }) {
  return <DispatchSection title="Dispatch Lifecycle" icon={<Path size={21} />} className={styles.lifecyclePanel}>{detail.statusCode === "CANCELLED" && <p className={styles.empty}>Cancelled. No further progression is available.</p>}<ol className={styles.lifecycle} aria-label="Dispatch lifecycle">{buildDispatchLifecycle(detail.statusCode).filter(step => step.code !== "CANCELLED").map(step => {
    const timestamp = dispatchStepTimestamp(detail, step.code);
    const isNext = Boolean(onAdvance && nextAction && nextAction.targetStatus === step.code);
    const point = <span className={styles.lifecyclePoint} aria-hidden="true">{step.state === "complete" ? <Check size={17} weight="bold" /> : <Truck size={17} />}</span>;
    return <li key={step.code} data-state={isNext ? "next" : step.state} aria-current={step.state === "current" ? "step" : undefined}>{isNext ? <button type="button" className={styles.lifecycleNext} disabled={busy} onClick={onAdvance} title={nextAction!.label}>{point}<strong>{step.label}</strong><small>{nextAction!.label}</small></button> : <>{point}<strong>{step.label}</strong>{step.state !== "upcoming" && timestamp ? <DispatchTime value={timestamp} /> : <small>{step.state === "upcoming" ? "Awaiting" : "Time not recorded"}</small>}</>}</li>;
  })}</ol></DispatchSection>;
}

export function DispatchAllocations({ detail, snapshot, busy = false, onRelease }: { detail: OperationalDispatchDetail; snapshot: OperationalSnapshot; busy?: boolean; onRelease?: (allocationId: number) => void }) {
  return <DispatchSection title={`Resource Allocations (${detail.resourceAllocations.length})`} icon={<Cube size={21} />} description="Recorded reserved and issued resources." className={styles.allocations} action={<Link className={styles.textLink} href="/resources">View resources <ArrowRight size={15} aria-hidden="true" /></Link>}>
    {detail.resourceAllocations.length ? <ul className={styles.allocationList}>{detail.resourceAllocations.map(allocation => {
      const resource = snapshot.inventory.find(item => item.inventoryId === allocation.inventoryId);
      return <li key={allocation.allocationId}><span className={styles.resourceIcon} aria-hidden="true"><Cube size={25} /></span><div><strong>{resource?.resourceName || `Inventory #${allocation.inventoryId}`}</strong><small>{resource?.resourceCode || "Inventory name unavailable"}</small><p>{allocation.quantityReserved} reserved · {allocation.quantityIssued} issued</p><DispatchBadge code={allocation.statusCode} />{onRelease && allocation.statusCode === "RESERVED" && <button type="button" className={styles.releaseButton} disabled={busy} onClick={() => onRelease(allocation.allocationId)}>Release to stock</button>}</div></li>;
    })}</ul> : <p className={styles.empty}>No resource allocations recorded for this dispatch.</p>}
  </DispatchSection>;
}

export function DispatchContext({ detail, incident }: { detail: OperationalDispatchDetail; incident?: OperationalIncident }) {
  const events = detail.timeline.filter(event => event.occurredAt).sort((a, b) => Date.parse(b.occurredAt!) - Date.parse(a.occurredAt!));
  return <div className={styles.context}>
    <DispatchSection title="Linked Incident" icon={<LinkSimple size={21} />}><div className={styles.linkedIncident}><DispatchCategory type={incident?.incidentTypeCode || "OTHER"} /><div><small>{compactReferences(detail.incidentReference)}</small><strong>{compactReferences(incident?.title) || "Incident context unavailable"}</strong>{incident && <p>{dispatchTypeLabel(incident.incidentTypeCode)}</p>}</div>{incident && <PriorityGlyph code={incident.priorityCode} label={humanizeIncidentCode(incident.priorityCode)} />}</div><Link className={styles.secondaryButton} href="/incidents">Open incident <ArrowRight size={15} aria-hidden="true" /></Link></DispatchSection>
    <DispatchSection title="Dispatch Activity" icon={<FileText size={21} />}><div className={styles.activity}>{events[0] ? <><strong>{humanizeDispatchCode(events[0].actionType)}</strong><p>{events[0].reason?.trim() || "Recorded dispatch event. No additional note supplied."}</p><DispatchTime value={events[0].occurredAt} /></> : <p>No dispatch event history returned.</p>}</div></DispatchSection>
  </div>;
}
