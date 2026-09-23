"use client";

import {
  Clock,
  MagnifyingGlass,
  MapPin,
  SpinnerGap,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";

import type {
  FacilityProjection,
  EvacuationCenterProjection,
  FacilityTab,
  HospitalProjection,
} from "../lib/facilities-workspace-model";
import {
  deriveFacilitiesWorkspaceModel,
  FACILITY_TABS,
  getFacilityTabForKey,
} from "../lib/facilities-workspace-model";
import { MapLoader } from "./map-loader";
import { useOperations } from "./operations-provider";
import styles from "../app/page.module.css";

const EMPTY_HOSPITALS = [] as const;
const EMPTY_EVACUATION_CENTERS = [] as const;

function formatCoordinates(
  coordinates: { latitude: number | null; longitude: number | null },
): string {
  return coordinates.latitude !== null &&
    coordinates.longitude !== null &&
    Number.isFinite(coordinates.latitude) &&
    Number.isFinite(coordinates.longitude)
    ? `${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}`
    : "Location unavailable";
}

function facilityLocation(facility: FacilityProjection): string {
  const district = facility.districtNo === null ? null : `District ${facility.districtNo}`;
  return [district, facility.barangayDisplayName, facility.address]
    .filter(Boolean)
    .join(" · ") || "Location details unavailable";
}

function facilityTypeLabel(facility: FacilityProjection): string {
  return facility.kind === "hospital" ? "Hospital" : "Evacuation center";
}

function facilityCode(facility: FacilityProjection): string {
  return facility.code === "Code unavailable" ? "Reference unavailable" : facility.code;
}

function facilityCapacityNote(facility: FacilityProjection): string | null {
  if (facility.kind !== "evacuation-center") return null;
  const detail = facility.available !== null
    ? `${facility.available} available`
    : facility.capacity !== null
      ? `${facility.capacity} capacity`
      : null;
  if (!detail) return null;
  return facility.operationalValuesSynthetic ? `${detail} · marked synthetic` : detail;
}

function formatTabLabel(tab: FacilityTab): string {
  return tab === "hospitals" ? "Hospitals" : "Evacuation Centers";
}

function FacilityList({
  facilities,
  selectedFacilityKey,
  onSelect,
  search,
  activeTab,
}: {
  facilities: readonly FacilityProjection[];
  selectedFacilityKey: string | null;
  onSelect: (key: string) => void;
  search: string;
  activeTab: FacilityTab;
}) {
  if (facilities.length === 0) {
    return (
      <p className={styles.facilitiesEmptyState}>
        {search.trim()
          ? `No ${formatTabLabel(activeTab).toLowerCase()} match the current search.`
          : `No ${formatTabLabel(activeTab).toLowerCase()} are available in this public snapshot.`}
      </p>
    );
  }

  return (
    <ul className={styles.facilitiesList} aria-label={`${formatTabLabel(activeTab)} list`}>
      {facilities.map((facility) => {
        const selected = facility.key === selectedFacilityKey;
        const capacityNote = facilityCapacityNote(facility);
        return (
          <li key={facility.key}>
            <button
              className={styles.facilitiesListItem}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(facility.key)}
            >
              <span className={styles.facilitiesListTopline}>
                <strong>{facility.name}</strong>
                <span className={styles.facilitiesStatus}>{facility.statusLabel}</span>
              </span>
              <span className={styles.facilitiesReference}>{facilityCode(facility)}</span>
              <span className={styles.facilitiesListMeta}>
                {facilityTypeLabel(facility)} · {facilityLocation(facility)}
              </span>
              {capacityNote ? <small>{capacityNote}</small> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function InspectorField({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function HospitalInspector({ hospital }: { hospital: HospitalProjection }) {
  return (
    <div className={styles.facilitiesInspectorContent}>
      <div className={styles.facilitiesInspectorIdentity}>
        <span>Hospital</span>
        <strong>{hospital.name}</strong>
        <p>{facilityCode(hospital)}</p>
      </div>
      <dl className={styles.facilitiesInspectorFacts}>
        <InspectorField label="Ownership" value={hospital.ownershipCode ?? "Unavailable"} />
        <InspectorField label="Status" value={hospital.statusLabel} />
        <InspectorField label="District / barangay" value={[hospital.districtNo === null ? null : `District ${hospital.districtNo}`, hospital.barangayDisplayName].filter(Boolean).join(" · ") || "Unavailable"} />
        <InspectorField label="Address" value={hospital.address ?? "Address unavailable"} />
        <InspectorField label="Contact" value={hospital.contactText ?? "Contact unavailable"} />
        <InspectorField label="Location" value={formatCoordinates(hospital.coordinates)} />
      </dl>
    </div>
  );
}

function EvacuationCenterInspector({ center }: { center: EvacuationCenterProjection }) {
  return (
    <div className={styles.facilitiesInspectorContent}>
      <div className={styles.facilitiesInspectorIdentity}>
        <span>Evacuation center</span>
        <strong>{center.name}</strong>
        <p>{facilityCode(center)}</p>
      </div>
      <dl className={styles.facilitiesInspectorFacts}>
        <InspectorField label="Status" value={center.statusLabel} />
        <InspectorField label="District / barangay" value={[center.districtNo === null ? null : `District ${center.districtNo}`, center.barangayDisplayName].filter(Boolean).join(" · ") || "Unavailable"} />
        <InspectorField label="Capacity" value={center.capacity ?? "—"} />
        <InspectorField label="Occupied" value={center.occupied ?? "—"} />
        <InspectorField label="Available" value={center.available ?? "—"} />
        <InspectorField label="Address" value={center.address ?? "Address unavailable"} />
        <InspectorField label="Contact" value={center.contactNumber ?? "Contact unavailable"} />
        <InspectorField label="Location" value={formatCoordinates(center.coordinates)} />
      </dl>
      {center.operationalValuesSynthetic ? (
        <p className={styles.facilitiesSyntheticNotice} role="status">
          Capacity values are marked synthetic by the public snapshot.
        </p>
      ) : null}
    </div>
  );
}

function FacilityInspector({ facility }: { facility: FacilityProjection | null }) {
  if (!facility) {
    return (
      <div className={styles.facilitiesInspectorEmpty}>
        <MapPin size={28} weight="duotone" aria-hidden="true" />
        <p>Select a facility to inspect its actual public fields.</p>
      </div>
    );
  }

  return facility.kind === "hospital" ? (
    <HospitalInspector hospital={facility} />
  ) : (
    <EvacuationCenterInspector center={facility} />
  );
}

export function FacilitiesWorkspace() {
  const {
    state,
    loading,
    error,
    retrySnapshot,
  } = useOperations();
  const [activeTab, setActiveTab] = useState<FacilityTab>("hospitals");
  const [search, setSearch] = useState("");
  const [selectedFacilityKey, setSelectedFacilityKey] = useState<string | null>(null);

  const hospitals = state.hospitals ?? EMPTY_HOSPITALS;
  const evacuationCenters = state.evacuationCenters ?? EMPTY_EVACUATION_CENTERS;
  const model = useMemo(
    () =>
      deriveFacilitiesWorkspaceModel({
        hospitals,
        evacuationCenters,
        activeTab,
        search,
        selectedFacilityKey,
      }),
    [activeTab, evacuationCenters, hospitals, search, selectedFacilityKey],
  );
  const hasPublicFacilities = hospitals.length > 0 || evacuationCenters.length > 0;
  const publicUnavailable = !loading && Boolean(error) && !hasPublicFacilities;

  const selectTab = (tab: FacilityTab) => {
    setActiveTab(tab);
    setSelectedFacilityKey(null);
  };

  const handleTabKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    tab: FacilityTab,
  ) => {
    const nextTab = getFacilityTabForKey(tab, event.key);
    if (!nextTab) return;

    event.preventDefault();
    selectTab(nextTab);
    document.getElementById(`facilities-tab-${nextTab}`)?.focus();
  };

  const pageHeader = (
    <header className={styles.facilitiesHeader}>
      <div>
        <p className={styles.facilitiesKicker}>Public facilities / Quezon City</p>
        <h1 id="facilities-title" className={styles.facilitiesTitle}>
          Facilities
        </h1>
        <p className={styles.facilitiesIntro}>
          Review hospitals and evacuation centers from the current public facility snapshot.
        </p>
      </div>
      <p className={styles.facilitiesUpdated}>
        <Clock size={15} weight="bold" aria-hidden="true" />
        {loading ? "Loading public facility snapshot" : "Snapshot follows the public operations feed"}
      </p>
    </header>
  );

  if (loading) {
    return (
      <section className={styles.facilitiesPage} aria-labelledby="facilities-title">
        {pageHeader}
        <div className={styles.facilitiesProtectedState}>
          <SpinnerGap className={styles.facilitiesSpinner} size={28} weight="bold" aria-hidden="true" />
          <h2>Loading facilities</h2>
          <p>Loading the latest public hospital and evacuation-center records.</p>
        </div>
      </section>
    );
  }

  if (publicUnavailable) {
    return (
      <section className={styles.facilitiesPage} aria-labelledby="facilities-title">
        {pageHeader}
        <div className={styles.facilitiesProtectedState}>
          <XCircle size={28} weight="duotone" aria-hidden="true" />
          <h2>Facility data unavailable</h2>
          <p>The public facility snapshot could not be loaded.</p>
          <button className={styles.facilitiesSecondaryButton} type="button" onClick={retrySnapshot}>
            Try again
          </button>
        </div>
      </section>
    );
  }

  const activeMapIsHospital = activeTab === "hospitals";
  const mapLabel = activeMapIsHospital ? "Hospital map" : "Evacuation center map";

  return (
    <section className={styles.facilitiesPage} aria-labelledby="facilities-title">
      {pageHeader}

      <div
        className={styles.facilitiesTabs}
        role="tablist"
        aria-label="Facility type"
        aria-orientation="horizontal"
      >
        {FACILITY_TABS.map((tab) => {
          const selected = activeTab === tab;
          const tabId = `facilities-tab-${tab}`;
          const panelId = `facilities-panel-${tab}`;
          const count = tab === "hospitals" ? model.counts.hospitals : model.counts.evacuationCenters;
          return (
            <button
              className={`${styles.facilitiesTab} ${selected ? styles.facilitiesTabActive : ""}`}
              id={tabId}
              key={tab}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onKeyDown={(event) => handleTabKeyDown(event, tab)}
              onClick={() => selectTab(tab)}
            >
              {formatTabLabel(tab)} <span>{count}</span>
            </button>
          );
        })}
      </div>

      <div
        className={styles.facilitiesWorkspace}
        id={`facilities-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`facilities-tab-${activeTab}`}
        tabIndex={0}
      >
        <section
          className={styles.facilitiesListPanel}
        >
          <header className={styles.facilitiesPanelHeader}>
            <div>
              <p className={styles.facilitiesSectionKicker}>Facility register</p>
              <h2>{formatTabLabel(activeTab)}</h2>
            </div>
            <span className={styles.facilitiesPanelCount}>{model.filteredFacilities.length}</span>
          </header>
          <form
            className={styles.facilitiesSearch}
            aria-label={`Search ${formatTabLabel(activeTab).toLowerCase()}`}
            onSubmit={(event) => event.preventDefault()}
          >
            <label>
              <span>Search</span>
              <span className={styles.facilitiesSearchControl}>
                <MagnifyingGlass size={16} weight="bold" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name, code, district, or address"
                />
              </span>
            </label>
          </form>
          <FacilityList
            facilities={model.filteredFacilities}
            selectedFacilityKey={model.selectedFacilityKey}
            onSelect={setSelectedFacilityKey}
            search={search}
            activeTab={activeTab}
          />
        </section>

        <figure className={styles.facilitiesMapPanel} aria-label={mapLabel}>
          <div className={styles.facilitiesMapRegion} role="region" aria-label={mapLabel}>
            <MapLoader
              alerts={[]}
              responders={[]}
              evacuationCenters={activeMapIsHospital ? [] : evacuationCenters}
              hospitals={activeMapIsHospital ? hospitals : []}
              selectedAlertId={null}
              newAlertIds={[]}
              layers={{
                responders: false,
                evacuationCenters: !activeMapIsHospital,
                hospitals: activeMapIsHospital,
              }}
              legendMode="facilities"
            />
          </div>
          <figcaption className={styles.facilitiesMapCaption}>
            {activeMapIsHospital ? "Hospitals" : "Evacuation centers"} with valid coordinates are shown from the public snapshot.
          </figcaption>
        </figure>

        <aside className={styles.facilitiesInspectorPanel} aria-labelledby="facilities-inspector-title">
          <header className={styles.facilitiesPanelHeader}>
            <div>
              <p className={styles.facilitiesSectionKicker}>Selected facility</p>
              <h2 id="facilities-inspector-title">Inspector</h2>
            </div>
            <WarningCircle size={20} weight="duotone" aria-hidden="true" />
          </header>
          <FacilityInspector facility={model.selectedFacility} />
          {model.selectedFacility ? (
            <p className={styles.facilitiesInspectorNote}>
              Facility records are display-only here; dispatch and routing actions remain outside this workspace.
            </p>
          ) : null}
        </aside>
      </div>
    </section>
  );
}
