"use client";

import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { OperationsClientError, type OperationsClient } from "../lib/operations-client";
import type {
  AdminResourceCategoryCode,
  AdminResourceRecord,
  AdminTeamStatusCode,
  AdminVehicleStatusCode,
  OperationalSnapshot,
} from "../lib/operational-types";

import styles from "./admin-workspace.module.css";

type MasterSection = "teams" | "vehicles" | "resources" | "stock";
type StockMode = "receive" | "issue" | "transfer";

const CATEGORY_OPTIONS: readonly AdminResourceCategoryCode[] = [
  "MEDICAL",
  "FOOD",
  "WATER",
  "SHELTER",
  "EQUIPMENT",
  "OTHER",
];

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export function AdminResourcesPanel({
  client,
  snapshot,
  onReloadOperational,
  onAuthError,
}: {
  client: OperationsClient;
  snapshot: OperationalSnapshot | null;
  onReloadOperational: () => Promise<void>;
  onAuthError: (error: unknown) => void;
}) {
  const [section, setSection] = useState<MasterSection>("teams");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Resource catalog fetched directly from /api/admin/resources
  const [catalog, setCatalog] = useState<AdminResourceRecord[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);

  // Teams state
  const [teamMode, setTeamMode] = useState<"edit" | "create">("edit");
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [teamCode, setTeamCode] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamStatus, setTeamStatus] = useState<AdminTeamStatusCode>("ACTIVE");
  const [teamLat, setTeamLat] = useState("");
  const [teamLng, setTeamLng] = useState("");

  // Vehicles state
  const [vehicleMode, setVehicleMode] = useState<"edit" | "create">("edit");
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);
  const [vehicleCode, setVehicleCode] = useState("");
  const [vehicleType, setVehicleType] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [vehicleTeamId, setVehicleTeamId] = useState("");
  const [vehicleStatus, setVehicleStatus] = useState<AdminVehicleStatusCode>("AVAILABLE");
  const [vehicleCapacity, setVehicleCapacity] = useState("");

  // Catalog state
  const [resourceMode, setResourceMode] = useState<"edit" | "create">("edit");
  const [selectedResourceId, setSelectedResourceId] = useState<number | null>(null);
  const [resourceCode, setResourceCode] = useState("");
  const [resourceName, setResourceName] = useState("");
  const [resourceCategory, setResourceCategory] =
    useState<AdminResourceCategoryCode>("MEDICAL");
  const [unitOfMeasure, setUnitOfMeasure] = useState("");
  const [minimumStock, setMinimumStock] = useState("0");
  const [resourceActive, setResourceActive] = useState(true);

  // Stock adjustment state
  const [stockMode, setStockMode] = useState<StockMode>("receive");
  const [inventoryId, setInventoryId] = useState("");
  const [destInventoryId, setDestInventoryId] = useState("");
  const [stockQuantity, setStockQuantity] = useState("");
  const [stockReference, setStockReference] = useState("");

  const teams = snapshot?.teams ?? [];
  const vehicles = snapshot?.vehicles ?? [];
  const inventory = useMemo(() => snapshot?.inventory ?? [], [snapshot?.inventory]);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const items = await client.fetchAdminResources();
      setCatalog(items);
      setSelectedResourceId((previous) =>
        previous !== null && items.some((item) => item.resourceId === previous)
          ? previous
          : items[0]?.resourceId ?? null,
      );
    } catch (loadError) {
      onAuthError(loadError);
      setError(
        loadError instanceof OperationsClientError
          ? loadError.message
          : "Resource catalog could not be loaded.",
      );
    } finally {
      setCatalogLoading(false);
    }
  }, [client, onAuthError]);

  useEffect(() => {
    if (section !== "resources") return;
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      if (!cancelled) await loadCatalog();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadCatalog, section]);

  const selectedTeam = teams.find((t) => t.teamId === selectedTeamId) ?? teams[0] ?? null;
  const selectedVehicle =
    vehicles.find((v) => v.vehicleId === selectedVehicleId) ?? vehicles[0] ?? null;
  const selectedResource =
    catalog.find((r) => r.resourceId === selectedResourceId) ?? catalog[0] ?? null;

  useEffect(() => {
    if (teamMode !== "edit" || !selectedTeam) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setSelectedTeamId(selectedTeam.teamId);
      setTeamCode(selectedTeam.teamCode);
      setTeamName(selectedTeam.teamName);
      setTeamStatus(selectedTeam.statusCode === "UNAVAILABLE" ? "UNAVAILABLE" : "ACTIVE");
      setTeamLat(
        selectedTeam.baseLocation?.latitude === null ||
          selectedTeam.baseLocation?.latitude === undefined
          ? ""
          : String(selectedTeam.baseLocation.latitude),
      );
      setTeamLng(
        selectedTeam.baseLocation?.longitude === null ||
          selectedTeam.baseLocation?.longitude === undefined
          ? ""
          : String(selectedTeam.baseLocation.longitude),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [selectedTeam, teamMode]);

  useEffect(() => {
    if (vehicleMode !== "edit" || !selectedVehicle) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setSelectedVehicleId(selectedVehicle.vehicleId);
      setVehicleCode(selectedVehicle.vehicleCode);
      setVehicleType(selectedVehicle.vehicleType);
      setPlateNumber(selectedVehicle.plateNumber ?? "");
      setVehicleTeamId(selectedVehicle.teamId === null ? "" : String(selectedVehicle.teamId));
      setVehicleStatus(
        selectedVehicle.statusCode === "MAINTENANCE" ||
          selectedVehicle.statusCode === "OUT_OF_SERVICE"
          ? selectedVehicle.statusCode
          : "AVAILABLE",
      );
      setVehicleCapacity(
        selectedVehicle.capacity === null || selectedVehicle.capacity === undefined
          ? ""
          : String(selectedVehicle.capacity),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [selectedVehicle, vehicleMode]);

  useEffect(() => {
    if (resourceMode !== "edit" || !selectedResource) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setSelectedResourceId(selectedResource.resourceId);
      setResourceCode(selectedResource.resourceCode);
      setResourceName(selectedResource.resourceName);
      setResourceCategory(
        CATEGORY_OPTIONS.includes(selectedResource.categoryCode as AdminResourceCategoryCode)
          ? (selectedResource.categoryCode as AdminResourceCategoryCode)
          : "OTHER",
      );
      setUnitOfMeasure(selectedResource.unitOfMeasure);
      setMinimumStock(String(selectedResource.minimumStock ?? 0));
      setResourceActive(selectedResource.isActive);
    });
    return () => {
      cancelled = true;
    };
  }, [resourceMode, selectedResource]);

  useEffect(() => {
    if ((!inventoryId && inventory[0]) || (!destInventoryId && inventory[1])) {
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (cancelled) return;
        if (!inventoryId && inventory[0]) {
          setInventoryId(String(inventory[0].inventoryId));
        }
        if (!destInventoryId && inventory[1]) {
          setDestInventoryId(String(inventory[1].inventoryId));
        }
      });
      return () => {
        cancelled = true;
      };
    }
    return undefined;
  }, [destInventoryId, inventory, inventoryId]);

  async function submitTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const payload = {
        teamCode: teamCode.trim(),
        teamName: teamName.trim(),
        statusCode: teamStatus,
        baseLatitude: parseOptionalNumber(teamLat),
        baseLongitude: parseOptionalNumber(teamLng),
      };
      if (teamMode === "create") {
        const created = await client.createAdminTeam(payload);
        setTeamMode("edit");
        setSelectedTeamId(created.teamId);
        setMessage(`Created team ${created.teamCode}.`);
      } else if (selectedTeam) {
        const updated = await client.updateAdminTeam(selectedTeam.teamId, payload);
        setMessage(`Updated team ${updated.teamCode}.`);
      }
      await onReloadOperational();
    } catch (err) {
      onAuthError(err);
      setError(err instanceof OperationsClientError ? err.message : "Team update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const payload = {
        vehicleCode: vehicleCode.trim(),
        vehicleType: vehicleType.trim(),
        plateNumber: plateNumber.trim(),
        teamId: vehicleTeamId ? Number(vehicleTeamId) : null,
        statusCode: vehicleStatus,
        capacity: parseOptionalNumber(vehicleCapacity),
      };
      if (vehicleMode === "create") {
        const created = await client.createAdminVehicle(payload);
        setVehicleMode("edit");
        setSelectedVehicleId(created.vehicleId);
        setMessage(`Created vehicle ${created.vehicleCode}.`);
      } else if (selectedVehicle) {
        const updated = await client.updateAdminVehicle(selectedVehicle.vehicleId, payload);
        setMessage(`Updated vehicle ${updated.vehicleCode}.`);
      }
      await onReloadOperational();
    } catch (err) {
      onAuthError(err);
      setError(err instanceof OperationsClientError ? err.message : "Vehicle update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const minStockNumber = Number(minimumStock);
      const payload = {
        resourceCode: resourceCode.trim(),
        resourceName: resourceName.trim(),
        categoryCode: resourceCategory,
        unitOfMeasure: unitOfMeasure.trim(),
        minimumStock: Number.isFinite(minStockNumber) && minStockNumber >= 0 ? minStockNumber : 0,
        isActive: resourceActive,
      };
      if (resourceMode === "create") {
        const created = await client.createAdminResource(payload);
        setResourceMode("edit");
        setSelectedResourceId(created.resourceId);
        setMessage(`Created resource ${created.resourceCode}.`);
      } else if (selectedResource) {
        const updated = await client.updateAdminResource(selectedResource.resourceId, payload);
        setMessage(`Updated resource ${updated.resourceCode}.`);
      }
      await Promise.all([loadCatalog(), onReloadOperational()]);
    } catch (err) {
      onAuthError(err);
      setError(err instanceof OperationsClientError ? err.message : "Resource catalog update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitStockMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const sourceId = Number(inventoryId);
    const qty = Number(stockQuantity);
    if (!Number.isSafeInteger(sourceId) || sourceId < 1) {
      setError("Select a valid inventory record.");
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setError("Quantity must be greater than zero.");
      return;
    }

    setBusy(true);
    try {
      if (stockMode === "receive") {
        await client.receiveResourceStock({
          inventoryId: sourceId,
          quantity: qty,
          movementReference: stockReference.trim() || undefined,
        });
        setMessage(`Recorded stock receipt (+${qty}) for inventory #${sourceId}.`);
      } else if (stockMode === "issue") {
        await client.issueResourceStock({
          inventoryId: sourceId,
          quantity: qty,
          movementReference: stockReference.trim() || undefined,
        });
        setMessage(`Recorded stock issue (-${qty}) from inventory #${sourceId}.`);
      } else {
        const targetId = Number(destInventoryId);
        if (!Number.isSafeInteger(targetId) || targetId < 1 || targetId === sourceId) {
          setError("Select a distinct destination inventory record.");
          setBusy(false);
          return;
        }
        await client.transferResourceStock({
          sourceInventoryId: sourceId,
          destinationInventoryId: targetId,
          quantity: qty,
          transferReference: stockReference.trim() || undefined,
        });
        setMessage(`Transferred ${qty} from inventory #${sourceId} to #${targetId}.`);
      }
      setStockQuantity("");
      setStockReference("");
      await onReloadOperational();
    } catch (err) {
      onAuthError(err);
      setError(err instanceof OperationsClientError ? err.message : "Stock adjustment failed.");
    } finally {
      setBusy(false);
    }
  }

  function changeSection(next: MasterSection) {
    setSection(next);
    setError(null);
    setMessage(null);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, minHeight: 0, flex: 1 }}>
      <div className={styles.subTabs} role="group" aria-label="Resource administration sections">
        {(
          [
            ["teams", `Response Teams (${teams.length})`],
            ["vehicles", `Vehicles (${vehicles.length})`],
            ["resources", `Resource Catalog (${catalog.length || "…"})`],
            ["stock", `Stock Movements (${inventory.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={styles.subTabButton}
            aria-pressed={section === key}
            onClick={() => changeSection(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <div className={styles.bannerError} role="alert">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className={styles.bannerSuccess} role="status">
          {message}
        </div>
      ) : null}

      <div className={styles.split}>
        <section className={styles.register} aria-label="Master data list">
          <div className={styles.toolbar}>
            <div style={{ flex: 1 }}>
              <strong style={{ fontSize: 14 }}>
                {section === "teams"
                  ? "Response Teams"
                  : section === "vehicles"
                    ? "Fleet & Vehicles"
                    : section === "resources"
                      ? "Resource Definitions"
                      : "Inventory Stock Holdings"}
              </strong>
            </div>
            {section === "teams" ? (
              <button
                type="button"
                className={styles.buttonPrimary}
                onClick={() => {
                  setTeamMode("create");
                  setTeamCode("");
                  setTeamName("");
                  setTeamStatus("ACTIVE");
                  setTeamLat("");
                  setTeamLng("");
                }}
              >
                <Plus size={15} aria-hidden="true" />
                Add team
              </button>
            ) : section === "vehicles" ? (
              <button
                type="button"
                className={styles.buttonPrimary}
                onClick={() => {
                  setVehicleMode("create");
                  setVehicleCode("");
                  setVehicleType("");
                  setPlateNumber("");
                  setVehicleTeamId("");
                  setVehicleStatus("AVAILABLE");
                  setVehicleCapacity("");
                }}
              >
                <Plus size={15} aria-hidden="true" />
                Add vehicle
              </button>
            ) : section === "resources" ? (
              <button
                type="button"
                className={styles.buttonPrimary}
                onClick={() => {
                  setResourceMode("create");
                  setResourceCode("");
                  setResourceName("");
                  setResourceCategory("MEDICAL");
                  setUnitOfMeasure("");
                  setMinimumStock("0");
                  setResourceActive(true);
                }}
              >
                <Plus size={15} aria-hidden="true" />
                Add resource
              </button>
            ) : null}
          </div>

          <div className={styles.tableScroll} tabIndex={0}>
            {section === "teams" ? (
              teams.length === 0 ? (
                <div className={styles.emptyState}>
                  <p>No teams returned yet.</p>
                </div>
              ) : (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Team</th>
                      <th scope="col">Status</th>
                      <th scope="col">Ready</th>
                      <th scope="col">Dispatches</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teams.map((team) => {
                      const selected = teamMode === "edit" && selectedTeam?.teamId === team.teamId;
                      return (
                        <tr
                          key={team.teamId}
                          data-selected={selected}
                          onClick={() => {
                            setTeamMode("edit");
                            setSelectedTeamId(team.teamId);
                          }}
                        >
                          <th scope="row">
                            <button
                              type="button"
                              className={styles.rowButton}
                              aria-pressed={selected}
                              onClick={() => {
                                setTeamMode("edit");
                                setSelectedTeamId(team.teamId);
                              }}
                            >
                              <span className={styles.rowPrimary}>{team.teamCode}</span>
                              <span className={styles.rowSecondary}>{team.teamName}</span>
                            </button>
                          </th>
                          <td>
                            <span
                              className={`${styles.badge} ${
                                team.statusCode === "ACTIVE"
                                  ? styles.badgeActive
                                  : styles.badgeWarning
                              }`}
                            >
                              {team.statusCode}
                            </span>
                          </td>
                          <td className={styles.numeric}>{team.availableResponderCount}</td>
                          <td className={styles.numeric}>{team.activeDispatchCount}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )
            ) : section === "vehicles" ? (
              vehicles.length === 0 ? (
                <div className={styles.emptyState}>
                  <p>No vehicles returned yet.</p>
                </div>
              ) : (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Vehicle</th>
                      <th scope="col">Plate</th>
                      <th scope="col">Team</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vehicles.map((vehicle) => {
                      const selected =
                        vehicleMode === "edit" && selectedVehicle?.vehicleId === vehicle.vehicleId;
                      return (
                        <tr
                          key={vehicle.vehicleId}
                          data-selected={selected}
                          onClick={() => {
                            setVehicleMode("edit");
                            setSelectedVehicleId(vehicle.vehicleId);
                          }}
                        >
                          <th scope="row">
                            <button
                              type="button"
                              className={styles.rowButton}
                              aria-pressed={selected}
                              onClick={() => {
                                setVehicleMode("edit");
                                setSelectedVehicleId(vehicle.vehicleId);
                              }}
                            >
                              <span className={styles.rowPrimary}>{vehicle.vehicleCode}</span>
                              <span className={styles.rowSecondary}>{vehicle.vehicleType}</span>
                            </button>
                          </th>
                          <td className={styles.numeric}>{vehicle.plateNumber ?? "—"}</td>
                          <td>{vehicle.teamName ?? (vehicle.teamId ? `Team #${vehicle.teamId}` : "Unassigned")}</td>
                          <td>
                            <span
                              className={`${styles.badge} ${
                                vehicle.statusCode === "AVAILABLE"
                                  ? styles.badgeActive
                                  : vehicle.statusCode === "OUT_OF_SERVICE"
                                    ? styles.badgeDisabled
                                    : styles.badgeWarning
                              }`}
                            >
                              {vehicle.statusCode}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )
            ) : section === "resources" ? (
              catalogLoading && catalog.length === 0 ? (
                <div className={styles.emptyState}>
                  <p>Loading resource definitions…</p>
                </div>
              ) : catalog.length === 0 ? (
                <div className={styles.emptyState}>
                  <WarningCircle size={26} aria-hidden="true" />
                  <h3>No resource items</h3>
                  <p>Add a resource catalog item to track inventory levels.</p>
                </div>
              ) : (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Resource</th>
                      <th scope="col">Category</th>
                      <th scope="col">Unit</th>
                      <th scope="col">Min Stock</th>
                      <th scope="col">Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {catalog.map((item) => {
                      const selected =
                        resourceMode === "edit" && selectedResource?.resourceId === item.resourceId;
                      return (
                        <tr
                          key={item.resourceId}
                          data-selected={selected}
                          onClick={() => {
                            setResourceMode("edit");
                            setSelectedResourceId(item.resourceId);
                          }}
                        >
                          <th scope="row">
                            <button
                              type="button"
                              className={styles.rowButton}
                              aria-pressed={selected}
                              onClick={() => {
                                setResourceMode("edit");
                                setSelectedResourceId(item.resourceId);
                              }}
                            >
                              <span className={styles.rowPrimary}>{item.resourceCode}</span>
                              <span className={styles.rowSecondary}>{item.resourceName}</span>
                            </button>
                          </th>
                          <td>{item.categoryCode}</td>
                          <td>{item.unitOfMeasure}</td>
                          <td className={styles.numeric}>{item.minimumStock}</td>
                          <td>
                            <span
                              className={`${styles.badge} ${
                                item.isActive ? styles.badgeActive : styles.badgeDisabled
                              }`}
                            >
                              {item.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )
            ) : inventory.length === 0 ? (
              <div className={styles.emptyState}>
                <p>No inventory holdings returned.</p>
              </div>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Inventory / Resource</th>
                    <th scope="col">Holder</th>
                    <th scope="col">On Hand</th>
                    <th scope="col">Reserved</th>
                    <th scope="col">Available</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.map((holding) => {
                    const selected = Number(inventoryId) === holding.inventoryId;
                    return (
                      <tr
                        key={holding.inventoryId}
                        data-selected={selected}
                        onClick={() => setInventoryId(String(holding.inventoryId))}
                      >
                        <th scope="row">
                          <button
                            type="button"
                            className={styles.rowButton}
                            aria-pressed={selected}
                            onClick={() => setInventoryId(String(holding.inventoryId))}
                          >
                            <span className={styles.rowPrimary}>
                              #{holding.inventoryId} · {holding.resourceName}
                            </span>
                            <span className={styles.rowSecondary}>
                              {holding.resourceCode} · {holding.unitOfMeasure ?? "unit"}
                            </span>
                          </button>
                        </th>
                        <td>
                          {holding.holderName ?? holding.holderType}
                        </td>
                        <td className={styles.numeric}>{holding.quantityOnHand}</td>
                        <td className={styles.numeric}>{holding.quantityReserved}</td>
                        <td className={styles.numeric}>{holding.availableQuantity}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <aside className={styles.inspector} aria-label="Resource editor">
          {section === "teams" ? (
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h2>
                  {teamMode === "create"
                    ? "Create response team"
                    : selectedTeam
                      ? `Edit team ${selectedTeam.teamCode}`
                      : "Select a team"}
                </h2>
              </div>
              {teamMode === "create" || selectedTeam ? (
                <form className={styles.formGrid} onSubmit={(event) => void submitTeam(event)}>
                  <label className={styles.field}>
                    <span>Team code *</span>
                    <input
                      required
                      value={teamCode}
                      onChange={(event) => setTeamCode(event.target.value)}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Team name *</span>
                    <input
                      required
                      value={teamName}
                      onChange={(event) => setTeamName(event.target.value)}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Status *</span>
                    <select
                      value={teamStatus}
                      onChange={(event) => setTeamStatus(event.target.value as AdminTeamStatusCode)}
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="UNAVAILABLE">UNAVAILABLE</option>
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span>Base latitude</span>
                    <input
                      value={teamLat}
                      onChange={(event) => setTeamLat(event.target.value)}
                      placeholder="14.6760"
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Base longitude</span>
                    <input
                      value={teamLng}
                      onChange={(event) => setTeamLng(event.target.value)}
                      placeholder="121.0437"
                    />
                  </label>
                  <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                    <button type="submit" className={styles.buttonPrimary} disabled={busy}>
                      {busy ? "Saving…" : teamMode === "create" ? "Create team" : "Save team"}
                    </button>
                  </div>
                </form>
              ) : null}
            </section>
          ) : section === "vehicles" ? (
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h2>
                  {vehicleMode === "create"
                    ? "Create vehicle"
                    : selectedVehicle
                      ? `Edit vehicle ${selectedVehicle.vehicleCode}`
                      : "Select a vehicle"}
                </h2>
              </div>
              {vehicleMode === "create" || selectedVehicle ? (
                <form className={styles.formGrid} onSubmit={(event) => void submitVehicle(event)}>
                  <label className={styles.field}>
                    <span>Vehicle code *</span>
                    <input
                      required
                      value={vehicleCode}
                      onChange={(event) => setVehicleCode(event.target.value)}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Vehicle type *</span>
                    <input
                      required
                      value={vehicleType}
                      onChange={(event) => setVehicleType(event.target.value)}
                      placeholder="AMBULANCE / RESCUE_TRUCK"
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Plate number *</span>
                    <input
                      required
                      value={plateNumber}
                      onChange={(event) => setPlateNumber(event.target.value)}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Assigned team</span>
                    <select
                      value={vehicleTeamId}
                      onChange={(event) => setVehicleTeamId(event.target.value)}
                    >
                      <option value="">Unassigned</option>
                      {teams.map((t) => (
                        <option key={t.teamId} value={t.teamId}>
                          {t.teamCode} — {t.teamName}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span>Status *</span>
                    <select
                      value={vehicleStatus}
                      onChange={(event) =>
                        setVehicleStatus(event.target.value as AdminVehicleStatusCode)
                      }
                    >
                      <option value="AVAILABLE">AVAILABLE</option>
                      <option value="MAINTENANCE">MAINTENANCE</option>
                      <option value="OUT_OF_SERVICE">OUT_OF_SERVICE</option>
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span>Capacity</span>
                    <input
                      type="number"
                      min={0}
                      value={vehicleCapacity}
                      onChange={(event) => setVehicleCapacity(event.target.value)}
                    />
                  </label>
                  <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                    <button type="submit" className={styles.buttonPrimary} disabled={busy}>
                      {busy
                        ? "Saving…"
                        : vehicleMode === "create"
                          ? "Create vehicle"
                          : "Save vehicle"}
                    </button>
                  </div>
                </form>
              ) : null}
            </section>
          ) : section === "resources" ? (
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h2>
                  {resourceMode === "create"
                    ? "Create resource item"
                    : selectedResource
                      ? `Edit ${selectedResource.resourceCode}`
                      : "Select a resource"}
                </h2>
              </div>
              {resourceMode === "create" || selectedResource ? (
                <form className={styles.formGrid} onSubmit={(event) => void submitResource(event)}>
                  <label className={styles.field}>
                    <span>Resource code *</span>
                    <input
                      required
                      value={resourceCode}
                      onChange={(event) => setResourceCode(event.target.value)}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Resource name *</span>
                    <input
                      required
                      value={resourceName}
                      onChange={(event) => setResourceName(event.target.value)}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Category *</span>
                    <select
                      value={resourceCategory}
                      onChange={(event) =>
                        setResourceCategory(event.target.value as AdminResourceCategoryCode)
                      }
                    >
                      {CATEGORY_OPTIONS.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span>Unit of measure *</span>
                    <input
                      required
                      value={unitOfMeasure}
                      onChange={(event) => setUnitOfMeasure(event.target.value)}
                      placeholder="BOX / KIT / LITER"
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Minimum stock</span>
                    <input
                      type="number"
                      min={0}
                      value={minimumStock}
                      onChange={(event) => setMinimumStock(event.target.value)}
                    />
                  </label>
                  <label className={styles.fieldCheckbox}>
                    <input
                      type="checkbox"
                      checked={resourceActive}
                      onChange={(event) => setResourceActive(event.target.checked)}
                    />
                    <span>Active catalog item</span>
                  </label>
                  <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                    <button type="submit" className={styles.buttonPrimary} disabled={busy}>
                      {busy
                        ? "Saving…"
                        : resourceMode === "create"
                          ? "Create resource"
                          : "Save resource"}
                    </button>
                  </div>
                </form>
              ) : null}
            </section>
          ) : (
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <h2>Stock adjustment</h2>
                <div className={styles.subTabs}>
                  {(
                    [
                      ["receive", "Receive"],
                      ["issue", "Issue"],
                      ["transfer", "Transfer"],
                    ] as const
                  ).map(([modeKey, label]) => (
                    <button
                      key={modeKey}
                      type="button"
                      className={styles.subTabButton}
                      aria-pressed={stockMode === modeKey}
                      onClick={() => setStockMode(modeKey)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <form
                className={styles.formGrid}
                onSubmit={(event) => void submitStockMovement(event)}
              >
                <label className={`${styles.field} ${styles.fullWidth}`}>
                  <span>
                    {stockMode === "transfer" ? "Source inventory *" : "Target inventory *"}
                  </span>
                  <select
                    value={inventoryId}
                    onChange={(event) => setInventoryId(event.target.value)}
                  >
                    {inventory.map((row) => (
                      <option key={row.inventoryId} value={row.inventoryId}>
                        #{row.inventoryId} · {row.resourceName} ({row.holderName ?? row.holderType} · Avail {row.availableQuantity})
                      </option>
                    ))}
                  </select>
                </label>

                {stockMode === "transfer" ? (
                  <label className={`${styles.field} ${styles.fullWidth}`}>
                    <span>Destination inventory *</span>
                    <select
                      value={destInventoryId}
                      onChange={(event) => setDestInventoryId(event.target.value)}
                    >
                      {inventory.map((row) => (
                        <option key={row.inventoryId} value={row.inventoryId}>
                          #{row.inventoryId} · {row.resourceName} ({row.holderName ?? row.holderType})
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}

                <label className={styles.field}>
                  <span>Quantity *</span>
                  <input
                    required
                    type="number"
                    min={1}
                    step="1"
                    value={stockQuantity}
                    onChange={(event) => setStockQuantity(event.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span>Reference note</span>
                  <input
                    value={stockReference}
                    onChange={(event) => setStockReference(event.target.value)}
                    placeholder="PO / dispatch / ticket ref"
                  />
                </label>
                <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                  <button type="submit" className={styles.buttonPrimary} disabled={busy}>
                    {busy
                      ? "Submitting…"
                      : stockMode === "receive"
                        ? "Receive stock"
                        : stockMode === "issue"
                          ? "Issue stock"
                          : "Transfer stock"}
                  </button>
                </div>
              </form>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
