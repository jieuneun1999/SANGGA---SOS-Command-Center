"use client";

import { ArrowCounterClockwise, CaretRight, MagnifyingGlass, Package, Truck, User, UsersThree } from "@phosphor-icons/react";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { deriveResourcesWorkspaceModel, type ResourceAssetProjection, type ResourceCategory, type ResourceFilters } from "../lib/resources-workspace-model";
import { useOperations } from "./operations-provider";
import { AssetIcon, coordinates, inventoryCategory, inventoryHolder, quantity, ResourceInspector, StatusBadge, vehicleTeam } from "./resource-inspector";
import styles from "./resources-workspace.module.css";

const CATEGORIES = [
  { key: "team", label: "Response Teams", singular: "response team", icon: UsersThree, search: "Search team reference, name or status…" },
  { key: "vehicle", label: "Vehicles", singular: "vehicle", icon: Truck, search: "Search vehicle reference, type, team or status…" },
  { key: "inventory", label: "Equipment & Supplies", singular: "inventory", icon: Package, search: "Search resource, category, holder or unit…" },
] as const;
type CategoryState = { filters: ResourceFilters; selectedKey: string | null };
const initialCategory = (): CategoryState => ({ filters: { search: "" }, selectedKey: null });
const EMPTY = [] as const;

function Register({ rows, kind, selectedKey, onSelect }: { rows: readonly ResourceAssetProjection[]; kind: ResourceCategory; selectedKey: string | null; onSelect: (key: string) => void }) {
  const headings = kind === "team" ? ["Team / Reference", "Current State", "Available Responders", "Active Dispatches", "Base Location"]
    : kind === "vehicle" ? ["Vehicle / Reference", "Vehicle Type", "Associated Team", "Current State"]
    : ["Resource / Reference", "Category / Unit", "Holder", "On Hand", "Reserved", "Available"];
  return <div className={styles.tableScroll} role="region" aria-label={`${CATEGORIES.find(item => item.key === kind)!.label} register`} tabIndex={0}>
    <table className={styles.table} data-category={kind}>
      <caption>{CATEGORIES.find(item => item.key === kind)!.label}</caption>
      <thead><tr>{headings.map(label => <th key={label} scope="col">{label}</th>)}<th scope="col"><span className={styles.srOnly}>Inspect asset</span></th></tr></thead>
      <tbody>{rows.map(asset => <tr key={asset.key} data-selected={selectedKey === asset.key} onClick={() => onSelect(asset.key)}>
        <th scope="row"><button type="button" className={styles.rowSelect} aria-pressed={selectedKey === asset.key} onClick={() => onSelect(asset.key)}>
          <AssetIcon kind={asset.kind} /><span><strong>{asset.kind === "team" ? asset.teamCode : asset.kind === "vehicle" ? asset.vehicleCode : asset.resourceCode}</strong><small>{asset.kind === "team" ? asset.teamName : asset.kind === "vehicle" ? "Vehicle record" : asset.resourceName}</small></span>
        </button></th>
        {asset.kind === "team" && <><td><StatusBadge code={asset.statusCode} label={asset.statusLabel} /></td><td className={styles.numeric}>{quantity(asset.readyResponderCount)}</td><td className={styles.numeric}>{quantity(asset.activeDispatchCount)}</td><td className={styles.coordinates}>{coordinates(asset.baseLocation)}</td></>}
        {asset.kind === "vehicle" && <><td>{asset.vehicleType || "Type unavailable"}</td><td><strong>{vehicleTeam(asset)}</strong>{asset.teamName && <small>{asset.teamName}</small>}</td><td><StatusBadge code={asset.statusCode} label={asset.statusLabel} /></td></>}
        {asset.kind === "inventory" && <><td>{inventoryCategory(asset)}<small>{asset.unitOfMeasure ?? "Unit unavailable"}</small></td><td><strong>{inventoryHolder(asset)}</strong><small>{asset.holderType?.replaceAll("_", " ") ?? "Holder type unavailable"}</small></td><td className={styles.numeric}>{quantity(asset.quantityOnHand)}</td><td className={styles.numeric}>{quantity(asset.quantityReserved)}</td><td className={styles.numeric}><strong>{quantity(asset.availableQuantity)}</strong><small>{asset.unitOfMeasure ?? "Unit unavailable"}</small></td></>}
        <td className={styles.chevron}><CaretRight size={15} aria-hidden="true" /></td>
      </tr>)}</tbody>
    </table>
  </div>;
}

export function ResourcesWorkspace() {
  const { operatorSession, operationalSnapshot: snapshot, operationalLoading, openLogin, loadOperational } = useOperations();
  const [category, setCategory] = useState<ResourceCategory>("team");
  const [states, setStates] = useState<Record<ResourceCategory, CategoryState>>({ team: initialCategory(), vehicle: initialCategory(), inventory: initialCategory() });
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = states[category];
  const model = useMemo(() => deriveResourcesWorkspaceModel({
    category, teams: snapshot?.teams ?? EMPTY, responders: snapshot?.responders ?? EMPTY,
    vehicles: snapshot?.vehicles ?? EMPTY, inventory: snapshot?.inventory ?? EMPTY,
    filters: active.filters, selectedAssetKey: active.selectedKey,
  }), [snapshot, category, active]);
  const config = CATEGORIES.find(item => item.key === category)!;
  function update(patch: Partial<CategoryState>) { setStates(old => ({ ...old, [category]: { ...old[category], ...patch } })); }
  function filter(patch: Partial<ResourceFilters>) { update({ filters: { ...active.filters, ...patch } }); }
  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === "ArrowRight" ? (index + 1) % 3 : event.key === "ArrowLeft" ? (index + 2) % 3 : event.key === "Home" ? 0 : event.key === "End" ? 2 : null;
    if (next === null) return;
    event.preventDefault(); setCategory(CATEGORIES[next].key); tabs.current[next]?.focus();
  }
  const options = category === "inventory"
    ? [...new Map((snapshot?.inventory ?? EMPTY).map(item => [item.categoryCode?.trim().toUpperCase() || "UNCLASSIFIED", item.categoryLabel?.trim() || item.categoryCode?.trim() || "Classification unavailable"])).entries()].sort(([a], [b]) => a.localeCompare(b))
    : [...new Set((category === "team" ? snapshot?.teams ?? EMPTY : snapshot?.vehicles ?? EMPTY).map(item => item.statusCode.trim().toUpperCase()))].sort().map(code => [code, code.replaceAll("_", " ")]);
  const metrics = [
    { label: "Ready response teams", value: model.summary.teamsReady, icon: UsersThree, detail: "Within returned teams", tone: "success" },
    { label: "Available responders", value: model.summary.personnelReady, icon: User, detail: "Available records returned", tone: "info" },
    { label: "Available vehicles", value: model.summary.vehiclesReady, icon: Truck, detail: "Available records returned", tone: "info" },
    { label: "Tracked inventory records", value: model.counts.inventory, icon: Package, detail: "Across returned categories", tone: "inventory" },
  ];
  return <section className={styles.page} aria-labelledby="resources-title">
    <header className={styles.header}>
      <div className={styles.pageIdentity}><span className={styles.titleIcon}><UsersThree size={34} weight="duotone" aria-hidden="true" /></span><div><h1 id="resources-title">Resources</h1><p>Operational availability of response teams, vehicles, equipment and supplies.</p></div></div>
      <div className={styles.summary} role="group" aria-label="Resource readiness summary">{metrics.map(({ label, value, icon: Icon, detail, tone }) => <div key={label}><Icon size={30} weight="duotone" data-tone={tone} aria-hidden="true" /><dl><dt>{label}</dt><dd>{snapshot ? value : "—"}</dd><dd className={styles.metricDetail}>{detail}</dd></dl></div>)}</div>
    </header>
    {!operatorSession ? <div className={styles.empty}><h2>Operator access required</h2><p>Sign in to inspect resource readiness and inventory.</p><button type="button" className={styles.button} onClick={openLogin}>Sign in to view resources</button></div>
    : !snapshot ? <div className={styles.unavailable} role="status" aria-live="polite"><div className={styles.empty}><Package size={32} aria-hidden="true" /><h2>{operationalLoading ? "Loading resources" : "Resource data unavailable"}</h2><p>{operationalLoading ? "Loading the authenticated operational snapshot." : "The operational snapshot could not be loaded. Try again to retrieve current records."}</p>{operationalLoading ? <div className={styles.skeleton} aria-hidden="true" /> : <button type="button" className={styles.button} onClick={() => void loadOperational()}>Try again</button>}</div></div>
    : <>
      <div className={styles.tabs} role="tablist" aria-label="Resource categories">{CATEGORIES.map(({ key, label, icon: Icon }, index) => <button ref={el => { tabs.current[index] = el; }} key={key} type="button" role="tab" id={`resource-tab-${key}`} aria-selected={category === key} aria-controls={`resource-panel-${key}`} tabIndex={category === key ? 0 : -1} onClick={() => setCategory(key)} onKeyDown={event => moveTab(event, index)}><Icon size={23} weight="duotone" aria-hidden="true" />{label}<span>({model.counts[key]})</span></button>)}</div>
      {CATEGORIES.filter(item => item.key !== category).map(item => <div key={item.key} hidden role="tabpanel" id={`resource-panel-${item.key}`} aria-labelledby={`resource-tab-${item.key}`} />)}
      <div className={styles.workspace} role="tabpanel" id={`resource-panel-${category}`} aria-labelledby={`resource-tab-${category}`} tabIndex={0}>
        <section className={styles.register} aria-label={`${config.label} records`}>
          <form className={styles.toolbar} aria-label="Filter resource records" onSubmit={event => event.preventDefault()}>
            <label className={styles.search}><span className={styles.srOnly}>Search {config.label.toLowerCase()}</span><MagnifyingGlass size={20} aria-hidden="true" /><input type="search" placeholder={config.search} value={active.filters.search} onChange={event => filter({ search: event.target.value })} /></label>
            <label className={styles.filter}><span>{category === "inventory" ? "Category" : "Status"}</span><select value={category === "inventory" ? active.filters.categoryCode ?? "" : active.filters.status ?? ""} onChange={event => filter(category === "inventory" ? { categoryCode: event.target.value } : { status: event.target.value })}><option value="">{category === "inventory" ? "All categories" : "All statuses"}</option>{options.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
            <button type="button" className={styles.button} onClick={() => update({ filters: { search: "" } })} disabled={!active.filters.search && !active.filters.status && !active.filters.categoryCode}><ArrowCounterClockwise size={16} aria-hidden="true" />Reset</button>
          </form>
          {model.activeRows.length ? <Register rows={model.activeRows} kind={category} selectedKey={model.selectedAssetKey} onSelect={key => update({ selectedKey: key })} /> : <div className={styles.empty} role="status"><config.icon size={32} aria-hidden="true" /><h2>No {config.label.toLowerCase()} {active.filters.search || active.filters.status || active.filters.categoryCode ? "match these filters" : "returned"}</h2><p>{active.filters.search || active.filters.status || active.filters.categoryCode ? "Reset the filters to see all returned records." : `No ${config.singular} records are available in this snapshot.`}</p></div>}
          <footer className={styles.registerFooter}><span aria-live="polite">Showing {model.activeRows.length} of {model.counts[category]} returned {config.label.toLowerCase()}</span><span aria-live="polite">{operationalLoading ? "Refreshing snapshot…" : "Read-only snapshot"}</span></footer>
        </section>
        <ResourceInspector asset={model.selectedAsset} responders={snapshot.responders} />
      </div>
    </>}
  </section>;
}
