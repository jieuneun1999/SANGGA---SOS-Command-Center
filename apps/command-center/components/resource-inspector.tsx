import type { ReactNode } from "react";
import { ArrowRight, CheckCircle, FileText, MapPin, Package, ShieldCheck, Truck, UsersThree, WarningCircle } from "@phosphor-icons/react";
import { WorkspaceLink } from "./workspace-motion";
import { displayHolder, type ResourceAssetProjection, type ResourceInventoryProjection, type ResourceVehicleProjection } from "../lib/resources-workspace-model";
import type { OperationalResponder } from "../lib/operational-types";
import styles from "./resources-workspace.module.css";
import { StatusTag } from "./v4-tags";

function notReadyReason(asset: { statusCode: string; statusLabel: string; readyResponderCount: number; activeDispatchCount: number }): string {
  const reasons: string[] = [];
  if (asset.statusCode.toUpperCase() !== "ACTIVE") reasons.push(`team status is ${asset.statusLabel || asset.statusCode}`);
  if (asset.activeDispatchCount > 0) reasons.push(`busy with ${asset.activeDispatchCount} active dispatch${asset.activeDispatchCount === 1 ? "" : "es"}`);
  if (asset.readyResponderCount === 0) reasons.push("no available responders");
  const text = reasons.join("; ") || "readiness could not be confirmed";
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

export function coordinates(location: { latitude: number | null; longitude: number | null }): string {
  return location.latitude !== null && location.longitude !== null && Number.isFinite(location.latitude) && Number.isFinite(location.longitude)
    ? `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}` : "Coordinates unavailable";
}
export function quantity(value: number): string { return Number.isFinite(value) ? String(value) : "Unavailable"; }
export function inventoryCategory(item: ResourceInventoryProjection): string { return item.categoryLabel ?? item.categoryCode ?? "Classification unavailable"; }
export function inventoryHolder(item: ResourceInventoryProjection): string { return displayHolder(item.holderType, item.holderCode, item.holderName); }
export function vehicleTeam(asset: ResourceVehicleProjection): string { return asset.teamCode ?? (asset.teamId === null ? "Team unassigned" : "Team unavailable"); }
const STATUS_TONE: Record<string, string> = { ACTIVE: "success", AVAILABLE: "success", DEPLOYED: "info", ASSIGNED: "info", EN_ROUTE: "info", MAINTENANCE: "warning", UNAVAILABLE: "danger", OUT_OF_SERVICE: "danger" };
export function StatusBadge({ code, label }: { code: string; label: string }) {
  return <StatusTag className={styles.badge} code={code} tone={STATUS_TONE[code.toUpperCase()] ?? "neutral"} label={label} />;
}
export function AssetIcon({ kind, large = false }: { kind: ResourceAssetProjection["kind"]; large?: boolean }) {
  const Icon = kind === "team" ? UsersThree : kind === "vehicle" ? Truck : Package;
  return <span className={large ? styles.assetIconLarge : styles.assetIcon}><Icon size={large ? 36 : 25} weight="duotone" aria-hidden="true" /></span>;
}
function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return <section className={styles.inspectorSection} aria-label={title}><h3><span className={styles.sectionIcon}>{icon}</span>{title}</h3>{children}</section>;
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}
function recordedTime(value: string | null): string {
  if (!value || !Number.isFinite(Date.parse(value))) return "Time unavailable";
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(value)) + " PHT";
}
export function ResourceInspector({ asset, responders }: { asset: ResourceAssetProjection | null; responders: readonly OperationalResponder[] }) {
  if (!asset) return <aside className={styles.inspector} aria-label="Selected Asset" tabIndex={0}><div className={styles.empty}><Package size={30} aria-hidden="true" /><h2>No asset selected</h2><p>Select a matching record from the active category.</p></div></aside>;
  const HeadingIcon = asset.kind === "team" ? UsersThree : asset.kind === "vehicle" ? Truck : Package;
  const ReadinessIcon = asset.kind === "team" && asset.ready ? CheckCircle : WarningCircle;
  const label = asset.kind === "team" ? "Response Team" : asset.kind === "vehicle" ? "Vehicle" : "Equipment & Supplies";
  const code = asset.kind === "team" ? asset.teamCode : asset.kind === "vehicle" ? asset.vehicleCode : asset.resourceCode;
  const name = asset.kind === "team" ? asset.teamName : asset.kind === "vehicle" ? asset.vehicleType : asset.resourceName;
  const listedResponders = asset.kind === "team" ? responders.filter(row => row.teamId === asset.teamId) : [];
  return <aside className={styles.inspector} aria-label="Selected Asset" tabIndex={0} data-asset-key={asset.key}>
    <section className={styles.identity}>
      <div className={styles.inspectorHeading}><span className={styles.sectionIcon}><HeadingIcon size={21} aria-hidden="true" /></span><h2>Selected Asset</h2><span>{label}</span></div>
      <div className={styles.identityBody}><AssetIcon kind={asset.kind} large /><div><h3>{code}</h3><p>{name}</p>{asset.kind === "team" && <small><MapPin size={13} aria-hidden="true" />{coordinates(asset.baseLocation)}</small>}</div>
      {asset.kind !== "inventory" && <StatusBadge code={asset.statusCode} label={asset.statusLabel} />}</div>
    </section>
    <Section title={asset.kind === "team" ? "Team Details" : asset.kind === "vehicle" ? "Vehicle Details" : "Stock Details"} icon={<FileText size={20} aria-hidden="true" />}>
      <dl className={styles.facts}>
        <Field label={asset.kind === "team" ? "Team reference" : asset.kind === "vehicle" ? "Vehicle reference" : "Resource reference"}>{code}</Field>
        <Field label={asset.kind === "team" ? "Team name" : asset.kind === "vehicle" ? "Vehicle type" : "Resource name"}>{name}</Field>
        {asset.kind === "team" && <>
          <Field label="Current state"><StatusBadge code={asset.statusCode} label={asset.statusLabel} /></Field>
          <Field label="Available responders">{asset.readyResponderCount}</Field>
          <Field label="Active dispatches">{asset.activeDispatchCount}</Field>
          <Field label="Base coordinates">{coordinates(asset.baseLocation)}</Field>
        </>}
        {asset.kind === "vehicle" && <>
          <Field label="Current state"><StatusBadge code={asset.statusCode} label={asset.statusLabel} /></Field>
          <Field label="Associated team">{vehicleTeam(asset)}</Field>
          {asset.teamName && <Field label="Team name">{asset.teamName}</Field>}
          {asset.teamId !== null && <Field label="Team ID">{asset.teamId}</Field>}
        </>}
        {asset.kind === "inventory" && <>
          <Field label="Category">{inventoryCategory(asset)}</Field>
          <Field label="Unit of measure">{asset.unitOfMeasure ?? "Unit unavailable"}</Field>
          <Field label="Holder">{inventoryHolder(asset)}</Field>
          <Field label="Holder name">{asset.holderName || "Name unavailable"}</Field>
          <Field label="Holder type">{asset.holderType?.replaceAll("_", " ") ?? "Type unavailable"}</Field>
          <Field label="Last recorded update">{recordedTime(asset.updatedAt)}</Field>
        </>}
      </dl>
    </Section>
    {asset.kind === "team" && <>
      <Section title="Assignment Readiness" icon={<ShieldCheck size={20} aria-hidden="true" />}>
        <div className={styles.readiness} data-ready={asset.ready}><ReadinessIcon size={24} aria-hidden="true" /><div><strong>{asset.ready ? "Ready for assignment" : "Not ready for assignment"}</strong><p>{asset.ready ? `${asset.readyResponderCount} available responder${asset.readyResponderCount === 1 ? "" : "s"}, no active dispatch` : notReadyReason(asset)}</p></div></div>
        <p className={styles.note}>Ready means the team is Active, has an available responder and has no active dispatch.</p>
        {asset.activeDispatchCount > 0 && <WorkspaceLink className={styles.contextLink} href="/dispatches">Inspect dispatches<ArrowRight size={15} aria-hidden="true" /></WorkspaceLink>}
      </Section>
      {listedResponders.length > 0 && <Section title="Returned Responders" icon={<UsersThree size={20} aria-hidden="true" />}>
        <ul className={styles.responders}>{listedResponders.map(row => <li key={row.responderId}><div><strong>{row.displayName}</strong><small>{row.responderCode}</small></div><StatusBadge code={row.statusCode} label={row.statusCode.replaceAll("_", " ")} /></li>)}</ul>
        <p className={styles.note}>Recorded responders and their current states in this snapshot.</p>
      </Section>}
    </>}
    {asset.kind === "vehicle" && <Section title="Team Association" icon={<UsersThree size={20} aria-hidden="true" />}><div className={styles.association}><AssetIcon kind="team" /><div><strong>{vehicleTeam(asset)}</strong><p>{asset.teamName ?? (asset.teamId === null ? "No team is assigned to this vehicle." : "The associated team is not returned in this snapshot.")}</p></div></div></Section>}
    {asset.kind === "inventory" && <Section title="Recorded Stock" icon={<Package size={20} aria-hidden="true" />}><dl className={styles.stock}>{[{ label: "On hand", value: asset.quantityOnHand }, { label: "Reserved", value: asset.quantityReserved }, { label: "Available", value: asset.availableQuantity }].map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{quantity(value)}<small>{asset.unitOfMeasure ?? "Unit unavailable"}</small></dd></div>)}</dl>
      {(!asset.categoryCode || !asset.unitOfMeasure) && <p className={styles.note}>Classification is incomplete. Recorded quantities are shown without estimating a combined stock total.</p>}
      <p className={styles.note}>Read-only inventory. Reservations and issuance remain in the controlled dispatch workflow.</p>
    </Section>}
  </aside>;
}
