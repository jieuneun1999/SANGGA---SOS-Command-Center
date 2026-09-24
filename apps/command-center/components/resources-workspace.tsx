"use client";

import Link from "next/link";
import {
  ArrowRight,
  Clock,
  MagnifyingGlass,
  MapPin,
  Package,
  SpinnerGap,
  Truck,
  UsersThree,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";

import type { OperationalInventory } from "../lib/operational-types";
import {
  DEFAULT_RESOURCE_FILTERS,
  deriveResourcesWorkspaceModel,
  displayHolder,
  type ResourceAssetProjection,
  type ResourceFilters,
  type ResourceInventoryProjection,
  type ResourceQuantity,
  type ResourceTeamProjection,
  type ResourceVehicleProjection,
} from "../lib/resources-workspace-model";

import { useOperations } from "./operations-provider";
import styles from "../app/page.module.css";

const EMPTY_TEAMS = [] as const;
const EMPTY_RESPONDERS = [] as const;
const EMPTY_VEHICLES = [] as const;
const EMPTY_INVENTORY: readonly OperationalInventory[] = [];

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "Time unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";
  return (
    new Intl.DateTimeFormat("en-PH", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    }).format(date) + " UTC"
  );
}

function formatCoordinates(
  location: { latitude: number | null; longitude: number | null },
): string {
  return location.latitude !== null &&
    location.longitude !== null &&
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude)
    ? `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`
    : "—";
}

function formatQuantity(quantity: ResourceQuantity): string {
  return quantity.state === "known" ? String(quantity.value) : "—";
}

function quantityDetail(quantity: ResourceQuantity): string {
  return quantity.state === "known" ? "Available quantity" : quantity.reason;
}

function inventoryCategory(item: ResourceInventoryProjection): string {
  return item.categoryLabel ?? item.categoryCode ?? "Classification unavailable";
}

function vehicleTeam(vehicle: ResourceVehicleProjection): string {
  if (vehicle.teamCode) return vehicle.teamCode;
  return vehicle.teamId === null ? "Team unassigned" : "Team unavailable";
}

function inventoryHolder(item: ResourceInventoryProjection): string {
  return displayHolder(item.holderType, item.holderCode, item.holderName);
}

function recordEmptyMessage(search: string, record: string): string {
  return search.trim()
    ? `No ${record} records match the current search.`
    : `No ${record} records are available in this snapshot.`;
}

function SummaryCell({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className={styles.resourcesSummaryCell}>
      <dt>{label}</dt>
      <dd>{value}</dd>
      <dd className={styles.resourcesSummaryDetail}>{detail}</dd>
    </div>
  );
}

function TeamTable({
  rows,
  selectedAssetKey,
  onSelect,
  search,
}: {
  rows: readonly ResourceTeamProjection[];
  selectedAssetKey: string | null;
  onSelect: (key: string) => void;
  search: string;
}) {
  if (rows.length === 0) {
    return <p className={styles.resourcesEmptyState}>{recordEmptyMessage(search, "response team")}</p>;
  }

  return (
    <div
      className={styles.resourcesTableWrap}
      role="region"
      aria-label="Response teams table"
      tabIndex={0}
    >
      <table className={styles.resourcesTable}>
        <caption>Response teams</caption>
        <thead>
          <tr>
            <th scope="col">Team</th>
            <th scope="col">State &amp; activity</th>
            <th scope="col">Base</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((team) => (
            <tr key={team.key}>
              <th scope="row">
                <button
                  className={styles.resourcesTableSelect}
                  type="button"
                  aria-pressed={selectedAssetKey === team.key}
                  onClick={() => onSelect(team.key)}
                >
                  <strong>{team.teamCode}</strong>
                  <small>{team.teamName}</small>
                </button>
              </th>
              <td className={styles.resourcesTeamReadinessCell}>
                <div className={styles.resourcesTeamReadiness}>
                  <div className={styles.resourcesTeamState}>
                    <strong>{team.statusLabel}</strong>
                    <small>{team.ready ? "Ready for assignment" : "Not ready for assignment"}</small>
                  </div>
                  <dl className={styles.resourcesTeamMetrics}>
                    <div>
                      <dt>Ready responders</dt>
                      <dd>{team.readyResponderCount}</dd>
                    </div>
                    <div>
                      <dt>Active dispatches</dt>
                      <dd>{team.activeDispatchCount}</dd>
                    </div>
                  </dl>
                </div>
              </td>
              <td>
                <span className={styles.resourcesTableValueWithIcon}>
                  <MapPin size={13} weight="bold" aria-hidden="true" />
                  <span>{formatCoordinates(team.baseLocation)}</span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VehicleTable({
  rows,
  selectedAssetKey,
  onSelect,
  search,
}: {
  rows: readonly ResourceVehicleProjection[];
  selectedAssetKey: string | null;
  onSelect: (key: string) => void;
  search: string;
}) {
  if (rows.length === 0) {
    return <p className={styles.resourcesEmptyState}>{recordEmptyMessage(search, "vehicle")}</p>;
  }

  return (
    <div
      className={styles.resourcesTableWrap}
      role="region"
      aria-label="Vehicles table"
      tabIndex={0}
    >
      <table className={styles.resourcesTable}>
        <caption>Vehicles</caption>
        <thead>
          <tr>
            <th scope="col">Unit</th>
            <th scope="col">Type</th>
            <th scope="col">Team</th>
            <th scope="col">State</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((vehicle) => (
            <tr key={vehicle.key}>
              <th scope="row">
                <button
                  className={styles.resourcesTableSelect}
                  type="button"
                  aria-pressed={selectedAssetKey === vehicle.key}
                  onClick={() => onSelect(vehicle.key)}
                >
                  <strong>{vehicle.vehicleCode}</strong>
                  <small>Vehicle record</small>
                </button>
              </th>
              <td>{vehicle.vehicleType}</td>
              <td>{vehicleTeam(vehicle)}</td>
              <td>{vehicle.statusLabel}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InventoryTable({
  rows,
  selectedAssetKey,
  onSelect,
  search,
}: {
  rows: readonly ResourceInventoryProjection[];
  selectedAssetKey: string | null;
  onSelect: (key: string) => void;
  search: string;
}) {
  if (rows.length === 0) {
    return <p className={styles.resourcesEmptyState}>{recordEmptyMessage(search, "inventory")}</p>;
  }

  return (
    <div
      className={styles.resourcesTableWrap}
      role="region"
      aria-label="Equipment and supplies table"
      tabIndex={0}
    >
      <table className={styles.resourcesTable}>
        <caption>Equipment and supplies</caption>
        <thead>
          <tr>
            <th scope="col">Resource</th>
            <th scope="col">Category</th>
            <th scope="col">Holder</th>
            <th scope="col">On hand</th>
            <th scope="col">Reserved</th>
            <th scope="col">Available</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr key={item.key}>
              <th scope="row">
                <button
                  className={styles.resourcesTableSelect}
                  type="button"
                  aria-pressed={selectedAssetKey === item.key}
                  onClick={() => onSelect(item.key)}
                >
                  <strong>{item.resourceCode}</strong>
                  <small>{item.resourceName}</small>
                </button>
              </th>
              <td>
                <strong>{inventoryCategory(item)}</strong>
                <small>{item.unitOfMeasure ?? "Unit unavailable"}</small>
              </td>
              <td>
                <strong>{inventoryHolder(item)}</strong>
                <small>{item.holderType ? item.holderType.replace(/_/g, " ") : "Holder type unavailable"}</small>
              </td>
              <td>{item.quantityOnHand}</td>
              <td>{item.quantityReserved}</td>
              <td>
                <strong>{item.availableQuantity}</strong>
                <small>{item.unitOfMeasure ?? "Unit unavailable"}</small>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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

function AssetInspector({ asset }: { asset: ResourceAssetProjection | null }) {
  if (!asset) {
    return (
      <div className={styles.resourcesInspectorEmpty}>
        <Package size={28} weight="duotone" aria-hidden="true" />
        <p>Select a team, vehicle, or inventory record to inspect its actual fields.</p>
      </div>
    );
  }

  if (asset.kind === "team") {
    return (
      <div className={styles.resourcesInspectorContent}>
        <div className={styles.resourcesInspectorIdentity}>
          <span>Response team</span>
          <strong>{asset.teamCode}</strong>
          <p>{asset.teamName}</p>
        </div>
        <dl className={styles.resourcesInspectorFacts}>
          <InspectorField label="State" value={asset.statusLabel} />
          <InspectorField label="Ready responders" value={asset.readyResponderCount} />
          <InspectorField label="Active dispatches" value={asset.activeDispatchCount} />
          <InspectorField label="Base coordinates" value={formatCoordinates(asset.baseLocation)} />
          <InspectorField label="Readiness" value={asset.ready ? "Ready for assignment" : "Not ready for assignment"} />
        </dl>
        {asset.activeDispatchCount > 0 ? (
          <Link className={styles.resourcesInspectorLink} href="/dispatches">
            Open Dispatches <ArrowRight size={14} weight="bold" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    );
  }

  if (asset.kind === "vehicle") {
    return (
      <div className={styles.resourcesInspectorContent}>
        <div className={styles.resourcesInspectorIdentity}>
          <span>Vehicle</span>
          <strong>{asset.vehicleCode}</strong>
          <p>{asset.vehicleType}</p>
        </div>
        <dl className={styles.resourcesInspectorFacts}>
          <InspectorField label="State" value={asset.statusLabel} />
          <InspectorField label="Assigned team" value={vehicleTeam(asset)} />
          <InspectorField label="Team ID" value={asset.teamId ?? "—"} />
        </dl>
      </div>
    );
  }

  return (
    <div className={styles.resourcesInspectorContent}>
      <div className={styles.resourcesInspectorIdentity}>
        <span>Inventory record</span>
        <strong>{asset.resourceCode}</strong>
        <p>{asset.resourceName}</p>
      </div>
      <dl className={styles.resourcesInspectorFacts}>
        <InspectorField label="Category" value={inventoryCategory(asset)} />
        <InspectorField label="Unit" value={asset.unitOfMeasure ?? "—"} />
        <InspectorField label="Holder" value={inventoryHolder(asset)} />
        <InspectorField label="On hand" value={asset.quantityOnHand} />
        <InspectorField label="Reserved" value={asset.quantityReserved} />
        <InspectorField label="Available" value={asset.availableQuantity} />
        <InspectorField label="Updated" value={formatTimestamp(asset.updatedAt)} />
      </dl>
    </div>
  );
}

export function ResourcesWorkspace() {
  const {
    operatorSession,
    operationalSnapshot,
    operationalLoading,
    openLogin,
    loadOperational,
  } = useOperations();
  const [filters, setFilters] = useState<ResourceFilters>(DEFAULT_RESOURCE_FILTERS);
  const [selectedAssetKey, setSelectedAssetKey] = useState<string | null>(null);

  const teams = operationalSnapshot?.teams ?? EMPTY_TEAMS;
  const responders = operationalSnapshot?.responders ?? EMPTY_RESPONDERS;
  const vehicles = operationalSnapshot?.vehicles ?? EMPTY_VEHICLES;
  const inventory = operationalSnapshot?.inventory ?? EMPTY_INVENTORY;
  const model = useMemo(
    () =>
      deriveResourcesWorkspaceModel({
        teams,
        responders,
        vehicles,
        inventory,
        filters,
        selectedAssetKey,
      }),
    [filters, inventory, responders, selectedAssetKey, teams, vehicles],
  );

  const pageHeader = (
    <header className={styles.resourcesHeader}>
      <div>
        <p className={styles.resourcesKicker}>Readiness / Quezon City</p>
        <h1 id="resources-title" className={styles.resourcesTitle}>
          Resources
        </h1>
        <p className={styles.resourcesIntro}>
          Inspect operational personnel, assets, and inventory readiness from the current snapshot.
        </p>
      </div>
      <p className={styles.resourcesUpdated}>
        <Clock size={15} weight="bold" aria-hidden="true" />
        {operationalLoading ? "Refreshing operational snapshot" : "Snapshot follows the operations feed"}
      </p>
    </header>
  );

  if (!operatorSession) {
    return (
      <section className={styles.resourcesPage} aria-labelledby="resources-title">
        {pageHeader}
        <div className={styles.resourcesProtectedState}>
          <WarningCircle size={28} weight="duotone" aria-hidden="true" />
          <h2>Operator access required</h2>
          <p>Resource readiness and inventory records require an operator session.</p>
          <button className={styles.resourcesPrimaryButton} type="button" onClick={openLogin}>
            Sign in to view resources
          </button>
        </div>
      </section>
    );
  }

  if (!operationalSnapshot) {
    return (
      <section className={styles.resourcesPage} aria-labelledby="resources-title">
        {pageHeader}
        <div className={styles.resourcesProtectedState}>
          {operationalLoading ? (
            <SpinnerGap className={styles.resourcesSpinner} size={28} weight="bold" aria-hidden="true" />
          ) : (
            <XCircle size={28} weight="duotone" aria-hidden="true" />
          )}
          <h2>{operationalLoading ? "Loading resources" : "Resource data unavailable"}</h2>
          <p>
            {operationalLoading
              ? "Loading the latest authenticated operational snapshot."
              : "The authenticated operational snapshot could not be loaded."}
          </p>
          {!operationalLoading ? (
            <button className={styles.resourcesSecondaryButton} type="button" onClick={() => void loadOperational()}>
              Try again
            </button>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section className={styles.resourcesPage} aria-labelledby="resources-title">
      {pageHeader}

      <form
        className={styles.resourcesFilters}
        aria-label="Filter resource records"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className={styles.resourcesSearchField}>
          <span>Search records</span>
          <span className={styles.resourcesSearchControl}>
            <MagnifyingGlass size={16} weight="bold" aria-hidden="true" />
            <input
              type="search"
              value={filters.search}
              onChange={(event) => setFilters({ search: event.target.value })}
              placeholder="Team, vehicle, resource, or holder"
            />
          </span>
        </label>
        {filters.search.trim() ? (
          <button
            className={styles.resourcesClearButton}
            type="button"
            onClick={() => setFilters(DEFAULT_RESOURCE_FILTERS)}
          >
            Clear search
          </button>
        ) : null}
      </form>

      <dl className={styles.resourcesSummary} aria-label="Resource readiness summary">
        <SummaryCell
          label="Personnel Ready"
          value={String(model.summary.personnelReady)}
          detail="Available responders returned"
        />
        <SummaryCell
          label="Vehicles Ready"
          value={String(model.summary.vehiclesReady)}
          detail="Available vehicles returned"
        />
        <SummaryCell
          label="Equipment Available"
          value={formatQuantity(model.summary.equipmentAvailable)}
          detail={quantityDetail(model.summary.equipmentAvailable)}
        />
        <SummaryCell
          label="Medical Kits"
          value={formatQuantity(model.summary.medicalKitsAvailable)}
          detail={quantityDetail(model.summary.medicalKitsAvailable)}
        />
      </dl>

      <div className={styles.resourcesGrid}>
        <section className={`${styles.resourcesPanel} ${styles.resourcesTeamsPanel}`} aria-labelledby="resources-teams-title">
          <header className={styles.resourcesPanelHeader}>
            <div>
              <p className={styles.resourcesSectionKicker}>Personnel readiness</p>
              <h2 id="resources-teams-title">Response Teams</h2>
            </div>
            <span className={styles.resourcesPanelCount}>{model.summary.teamsReady} ready</span>
          </header>
          <TeamTable
            rows={model.teamRows}
            selectedAssetKey={model.selectedAssetKey}
            onSelect={setSelectedAssetKey}
            search={filters.search}
          />
        </section>

        <section className={`${styles.resourcesPanel} ${styles.resourcesVehiclesPanel}`} aria-labelledby="resources-vehicles-title">
          <header className={styles.resourcesPanelHeader}>
            <div>
              <p className={styles.resourcesSectionKicker}>Mobile assets</p>
              <h2 id="resources-vehicles-title">Vehicles</h2>
            </div>
            <Truck size={20} weight="duotone" aria-hidden="true" />
          </header>
          <VehicleTable
            rows={model.vehicleRows}
            selectedAssetKey={model.selectedAssetKey}
            onSelect={setSelectedAssetKey}
            search={filters.search}
          />
        </section>

        <section className={`${styles.resourcesPanel} ${styles.resourcesInventoryPanel}`} aria-labelledby="resources-inventory-title">
          <header className={styles.resourcesPanelHeader}>
            <div>
              <p className={styles.resourcesSectionKicker}>Stock position</p>
              <h2 id="resources-inventory-title">Equipment &amp; Supplies</h2>
            </div>
            <Package size={20} weight="duotone" aria-hidden="true" />
          </header>
          <InventoryTable
            rows={model.inventoryRows}
            selectedAssetKey={model.selectedAssetKey}
            onSelect={setSelectedAssetKey}
            search={filters.search}
          />
        </section>

        <aside className={`${styles.resourcesPanel} ${styles.resourcesInspectorPanel}`} aria-labelledby="resources-inspector-title">
          <header className={styles.resourcesPanelHeader}>
            <div>
              <p className={styles.resourcesSectionKicker}>Selected record</p>
              <h2 id="resources-inspector-title">Selected Asset</h2>
            </div>
            <UsersThree size={20} weight="duotone" aria-hidden="true" />
          </header>
          <AssetInspector asset={model.selectedAsset} />
        </aside>
      </div>
    </section>
  );
}
