"use client";

import { Buildings } from "@phosphor-icons/react/dist/csr/Buildings";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { CheckCircle } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { Crosshair } from "@phosphor-icons/react/dist/csr/Crosshair";
import { Info } from "@phosphor-icons/react/dist/csr/Info";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { MapPin } from "@phosphor-icons/react/dist/csr/MapPin";
import { MapTrifold } from "@phosphor-icons/react/dist/csr/MapTrifold";
import { Phone } from "@phosphor-icons/react/dist/csr/Phone";
import { SpinnerGap } from "@phosphor-icons/react/dist/csr/SpinnerGap";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { humanizeCode } from "../lib/display-format";
import { deriveFacilitiesWorkspaceModel, FACILITY_TABS, getFacilityTabForKey, type FacilityProjection, type FacilityTab } from "../lib/facilities-workspace-model";
import { hasFacilityCoordinates } from "../lib/facility-symbols";
import { FacilitySymbol } from "./facility-symbol";
import { MapLoader } from "./map-loader";
import { useOperations } from "./operations-provider";
import styles from "./facilities-workspace.module.css";

const EMPTY = [] as const;
const EMPTY_MAP: never[] = [];
const HOSPITAL_LAYERS = { responders: false, evacuationCenters: false, hospitals: true };
const EVACUATION_LAYERS = { responders: false, evacuationCenters: true, hospitals: false };
const tabLabel = (tab: FacilityTab) => tab === "hospitals" ? "Hospitals" : "Evacuation Centers";
const locationLabel = (facility: FacilityProjection) => [facility.barangayDisplayName, facility.districtNo === null ? null : `District ${facility.districtNo}`].filter(Boolean).join(" · ") || facility.address || "Location details unavailable";

function Field({ label, children, icon }: { label: string; children: ReactNode; icon: ReactNode }) {
  return <div className={styles.field}>
    <dt>
      <span aria-hidden="true">{icon}</span>
      <span>{label}</span>
    </dt>
    <dd>{children}</dd>
  </div>;
}

function FacilityInspector({ facility }: { facility: FacilityProjection | null }) {
  if (!facility) return <div className={styles.empty}>
    <MapPin size={30} aria-hidden="true" />
    <h3>No facility selected</h3>
    <p>Select a record from the register or map to inspect its details.</p>
  </div>;
  const hospital = facility.kind === "hospital";
  const coordinates = hasFacilityCoordinates(facility.coordinates) ? `${facility.coordinates.latitude.toFixed(5)}, ${facility.coordinates.longitude.toFixed(5)}` : "Location unavailable";
  return <>
    <div className={styles.identity}>
      <FacilitySymbol kind={facility.kind} />
      <div>
        <span>{hospital ? "Hospital" : "Evacuation center"}</span>
        <h3>{facility.name}</h3>
        <p>{facility.code}</p>
      </div>
    </div>
    <h3 className={styles.detailsTitle}>Details</h3>
    {!hospital && <section className={styles.capacity} aria-label="Recorded capacity">
      {facility.operationalValuesSynthetic && <strong className={styles.synthetic}>SYNTHETIC OPERATIONAL VALUES</strong>}
      <dl>{[["Capacity", facility.capacity], ["Occupied", facility.occupied], ["Available", facility.available]].map(([label, value]) => <div key={label}>
        <dt>{label}</dt>
        <dd>{value ?? "Unavailable"}</dd>
      </div>)}</dl>

    </section>}
    <dl className={styles.facts}>
      <Field label="Name" icon={<Buildings size={20} />}>{facility.name}</Field>
      {hospital && <Field label="Ownership" icon={<Buildings size={20} />}>{humanizeCode(facility.ownershipCode, "Ownership unavailable")}</Field>}
      <Field label="Address" icon={<MapPin size={20} />}>{facility.address ?? "Address unavailable"}</Field>
      <Field label="District / Barangay" icon={<MapTrifold size={20} />}>{[facility.districtNo === null ? null : `District ${facility.districtNo}`, facility.barangayDisplayName].filter(Boolean).join(" · ") || "Unavailable"}</Field>
      <Field label="Contact" icon={<Phone size={20} />}>{(hospital ? facility.contactText : facility.contactNumber) ?? "Contact unavailable"}</Field>
      <Field label="Coordinates" icon={<Crosshair size={20} />}>{coordinates}<small>{hasFacilityCoordinates(facility.coordinates) ? "WGS84 (decimal degrees)" : "No marker is plotted for this record."}</small>
        {hospital && facility.mapLocationSource && <small>Published map reference · <a href={facility.mapLocationSource.url} target="_blank" rel="noreferrer">{facility.mapLocationSource.label}</a>. Campus point, not a verified entrance.</small>}
      </Field>
      <Field label="Recorded status" icon={<CheckCircle size={20} />}>
        <strong className={styles.recordedStatus}>{facility.statusLabel}</strong>
        <small>Recorded reference status, not live availability.</small>
      </Field>
    </dl>
    <p className={styles.notice}>
      <Info size={22} aria-hidden="true" />
      <span>{hospital ? "Facility reference information. Live bed availability is not provided." : "Facility reference information. Recorded capacity and occupancy are not a live availability guarantee."}</span>
    </p>
  </>;
}

export function FacilitiesWorkspace() {
  const { state, loading, error, retrySnapshot } = useOperations();
  const [activeTab, setActiveTab] = useState<FacilityTab>("hospitals");
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const hospitals = state.hospitals ?? EMPTY;
  const evacuationCenters = state.evacuationCenters ?? EMPTY;
  const model = useMemo(() => deriveFacilitiesWorkspaceModel({ hospitals, evacuationCenters, activeTab, search, selectedFacilityKey: selection }), [hospitals, evacuationCenters, activeTab, search, selection]);
  // Search and category changes constrain both register and plotted records.
  const visibleIds = model.filteredFacilities.map(facility => facility.id).join("|");
  const mapHospitals = useMemo(() => activeTab === "hospitals" ? hospitals.filter(item => visibleIds.split("|").includes(item.id)) : EMPTY_MAP, [activeTab, hospitals, visibleIds]);
  const mapCenters = useMemo(() => activeTab === "evacuation-centers" ? evacuationCenters.filter(item => visibleIds.split("|").includes(item.id)) : EMPTY_MAP, [activeTab, evacuationCenters, visibleIds]);
  const select = useCallback((key: string) => { setSelection(key); setFocusRequest(value => value + 1); }, []);
  const selectTab = (tab: FacilityTab) => { setActiveTab(tab); setSelection(null); setSearch(""); };
  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, tab: FacilityTab) => {
    const next = getFacilityTabForKey(tab, event.key);
    if (!next) return;
    event.preventDefault(); selectTab(next); document.getElementById(`facilities-tab-${next}`)?.focus();
  };
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const revealSelection = () => {
      const row = list.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
      if (!row) return;
      const bounds = list.getBoundingClientRect();
      const selected = row.getBoundingClientRect();
      if (selected.top < bounds.top) list.scrollTop -= bounds.top - selected.top;
      else if (selected.bottom > bounds.bottom) list.scrollTop += selected.bottom - bounds.bottom;
    };
    revealSelection();
    const observer = new ResizeObserver(revealSelection);
    observer.observe(list);
    return () => observer.disconnect();
  }, [model.selectedFacilityKey, loading]);
  const failed = !loading && Boolean(error) && !hospitals.length && !evacuationCenters.length;
  const category = activeTab === "hospitals" ? "hospital" : "evacuation-center";
  const panelId = `facilities-panel-${activeTab}`;
  return <section className={styles.workspace} aria-labelledby="facilities-title">
    <section className={styles.register} aria-label="Facility register">
      <header className={styles.header}>
        <h1 id="facilities-title">Facilities</h1>
        <p>Locate and inspect hospital and evacuation-center records across Quezon City.</p>
      </header>
      <div className={styles.tabs} role="tablist" aria-label="Facility type">
        {FACILITY_TABS.map(tab => <button key={tab} id={`facilities-tab-${tab}`} type="button" role="tab" aria-selected={activeTab === tab} aria-controls={`facilities-panel-${tab}`} tabIndex={activeTab === tab ? 0 : -1} onClick={() => selectTab(tab)} onKeyDown={event => onTabKey(event, tab)}>
          <FacilitySymbol kind={tab === "hospitals" ? "hospital" : "evacuation-center"} />
          <span>{tabLabel(tab)} <small>({loading || failed ? "—" : tab === "hospitals" ? model.counts.hospitals : model.counts.evacuationCenters})</small>
          </span>
        </button>)}
      </div>
      <label className={styles.search}>
        <MagnifyingGlass size={19} aria-hidden="true" />
        <span className={styles.srOnly}>Search {tabLabel(activeTab).toLowerCase()}</span>
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={activeTab === "hospitals" ? "Search hospital, location, or reference…" : "Search center, location, or reference…"} />
      </label>
      {error && !failed && <p className={styles.feedWarning} role="status">Snapshot refresh unavailable. Showing the last received records. <button type="button" onClick={retrySnapshot}>Retry</button>
      </p>}
      <div ref={listRef} className={styles.listRegion} id={panelId} role="tabpanel" aria-labelledby={`facilities-tab-${activeTab}`} tabIndex={0}>
        {loading || failed ? <div className={styles.empty} role="status">{loading ? <SpinnerGap size={28} aria-hidden="true" /> : <WarningCircle size={28} aria-hidden="true" />}<h2>{loading ? "Loading facilities" : "Facility data unavailable"}</h2>
          <p>{loading ? "Retrieving hospital and evacuation-center records." : "The public facility snapshot could not be loaded."}</p>{failed && <button type="button" onClick={retrySnapshot}>Try again</button>}</div> : !model.filteredFacilities.length ? <div className={styles.empty}>
            <MapPin size={28} aria-hidden="true" />
            <h2>{search.trim() ? "No matching facilities" : `No ${tabLabel(activeTab).toLowerCase()}`}</h2>
            <p>{search.trim() ? "Try another name, reference, district or address." : "No records in this category were returned by the public snapshot."}</p>{search && <button type="button" onClick={() => setSearch("")}>Clear search</button>}</div> : <ul className={styles.list} aria-label={`${tabLabel(activeTab)} list`}>{model.filteredFacilities.map(facility => <li key={facility.key}>
              <button type="button" className={styles.row} aria-pressed={model.selectedFacilityKey === facility.key} onClick={() => select(facility.key)} data-facility-row={facility.key}>
                <FacilitySymbol kind={facility.kind} />
                <span>
                  <strong>{facility.name}</strong>
                  <small>{facility.code}</small>
                  <span className={styles.location}>
                    <MapPin size={13} aria-hidden="true" />{locationLabel(facility)}</span>
                </span>
                <CaretRight size={15} aria-hidden="true" />
              </button>
            </li>)}</ul>}
      </div>
      {FACILITY_TABS.filter(tab => tab !== activeTab).map(tab => <div key={tab} id={`facilities-panel-${tab}`} role="tabpanel" aria-labelledby={`facilities-tab-${tab}`} hidden />)}
      <p className={styles.registerFooter}>{loading || failed ? "Public facility reference records" : `${model.filteredFacilities.length} ${model.filteredFacilities.length === 1 ? "record" : "records"} · ${tabLabel(activeTab)}`}</p>
    </section>
    <figure className={styles.mapPanel} aria-label={`${tabLabel(activeTab)} map`}>
      <MapLoader alerts={EMPTY_MAP} responders={EMPTY_MAP} hospitals={mapHospitals} evacuationCenters={mapCenters} selectedAlertId={null} newAlertIds={EMPTY_MAP} layers={activeTab === "hospitals" ? HOSPITAL_LAYERS : EVACUATION_LAYERS} legendMode="facilities" facilitySelection={{ category, selectedKey: model.selectedFacilityKey, onSelect: select, focusRequest }} />
      <figcaption className={styles.mapContext}>
        <MapPin size={16} aria-hidden="true" />
        <span>Quezon City facility map<small>Read-only reference locations</small>
        </span>
      </figcaption>
    </figure>
    <aside className={styles.inspector} aria-labelledby="facilities-inspector-title" data-facility-key={model.selectedFacilityKey ?? ""} tabIndex={0}>
      <h2 id="facilities-inspector-title">Selected Facility</h2>
      <FacilityInspector facility={loading || failed ? null : model.selectedFacility} />
    </aside>
  </section>;
}
