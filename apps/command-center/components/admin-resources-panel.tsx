"use client";

import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { humanizeCode } from "../lib/display-format";
import type { AdminDeletableKind, OperationsClient } from "../lib/operations-client";
import type {
  AdminReferenceData,
  AdminResourceCategoryCode,
  AdminResourceRecord,
  AdminTeamStatusCode,
  AdminVehicleStatusCode,
  OperationalSnapshot,
  UpdateAdminResourceInput,
  UpdateAdminTeamInput,
  UpdateAdminVehicleInput,
} from "../lib/operational-types";

import { AdminInventorySection } from "./admin-inventory-section";
import {
  ConfirmDialog,
  FieldError,
  LifecycleCard,
  ReadOnlyField,
  SearchBox,
  SectionHeading,
  errorMessage,
  matches,
  parseCoordinates,
  parseOptionalNumber,
  type ConfirmRequest,
  type FieldErrors,
  type LifecycleAction,
} from "./admin-master-shared";
import { AdminRespondersSection } from "./admin-responders-section";
import styles from "./admin-workspace.module.css";

type MasterSection = "teams" | "responders" | "vehicles" | "resources" | "holdings" | "stock";

const CATEGORY_OPTIONS: readonly AdminResourceCategoryCode[] = ["MEDICAL", "FOOD", "WATER", "SHELTER", "EQUIPMENT", "OTHER"];
const OTHER = "__other__";

export type ConfirmOptions = ConfirmRequest & { fallback?: { label: string; run: () => Promise<void> } };

export type AdminSectionContext = {
  client: OperationsClient;
  snapshot: OperationalSnapshot | null;
  reference: AdminReferenceData | null;
  catalog: AdminResourceRecord[];
  busy: boolean;
  run: (work: () => Promise<string | void>, fallback: string) => Promise<boolean>;
  confirm: (options: ConfirmOptions) => void;
  deleteRecord: (
    kind: AdminDeletableKind,
    id: number,
    label: string,
    consequence: string,
    options?: { archive?: { label: string; run: () => Promise<void> }; afterDelete?: () => Promise<void> },
  ) => void;
  reloadOperational: () => Promise<void>;
  reloadCatalog: () => Promise<void>;
  openSection: (section: MasterSection, focusInventoryId?: number) => void;
  focusInventoryId: number | null;
};

function useDiscardGuard(dirty: boolean) {
  return useCallback(
    (proceed: () => void) => {
      if (!dirty || window.confirm("Discard unsaved changes to this record?")) proceed();
    },
    [dirty],
  );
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
  const [catalog, setCatalog] = useState<AdminResourceRecord[]>([]);
  const [reference, setReference] = useState<AdminReferenceData | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [focusInventoryId, setFocusInventoryId] = useState<number | null>(null);

  const reloadCatalog = useCallback(async () => {
    try {
      setCatalog(await client.fetchAdminResources());
    } catch (loadError) {
      onAuthError(loadError);
      setError(errorMessage(loadError, "Resource catalog could not be loaded."));
    }
  }, [client, onAuthError]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [items, ref] = await Promise.all([client.fetchAdminResources(), client.fetchAdminReference()]);
        if (cancelled) return;
        setCatalog(items);
        setReference(ref);
      } catch (loadError) {
        if (cancelled) return;
        onAuthError(loadError);
        setError(errorMessage(loadError, "Administration reference data could not be loaded."));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [client, onAuthError]);

  const run = useCallback(
    async (work: () => Promise<string | void>, fallback: string) => {
      setBusy(true);
      setError(null);
      setMessage(null);
      try {
        const result = await work();
        if (result) setMessage(result);
        return true;
      } catch (runError) {
        onAuthError(runError);
        setError(errorMessage(runError, fallback));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [onAuthError],
  );

  const confirm = useCallback((options: ConfirmOptions) => {
    setConfirmError(null);
    setConfirmState(options);
  }, []);

  const deleteRecord = useCallback<AdminSectionContext["deleteRecord"]>(
    (kind, id, label, consequence, options) => {
      confirm({
        title: `Delete ${label}?`,
        body: `${consequence} This cannot be undone. Records with history are protected and will not be deleted.`,
        confirmLabel: "Delete permanently",
        tone: "danger",
        fallback: options?.archive,
        run: async () => {
          const result = await client.deleteAdminRecord(kind, id);
          setMessage(`Deleted ${result.label}. The deletion is recorded in Administrative Audit.`);
          await Promise.all([
            onReloadOperational(),
            kind === "resource" ? reloadCatalog() : Promise.resolve(),
            options?.afterDelete?.() ?? Promise.resolve(),
          ]);
        },
      });
    },
    [client, confirm, onReloadOperational, reloadCatalog],
  );

  async function runConfirm() {
    if (!confirmState) return;
    setBusy(true);
    setConfirmError(null);
    try {
      await confirmState.run();
      setConfirmState(null);
    } catch (runError) {
      onAuthError(runError);
      setConfirmError(errorMessage(runError, "The action could not be completed."));
    } finally {
      setBusy(false);
    }
  }

  const openSection = useCallback((next: MasterSection, inventoryId?: number) => {
    // Stock changes now live inside Inventory Holdings.
    setSection(next === "stock" ? "holdings" : next);
    setFocusInventoryId(inventoryId ?? null);
  }, []);

  const ctx: AdminSectionContext = {
    client,
    snapshot,
    reference,
    catalog,
    busy,
    run,
    confirm,
    deleteRecord,
    reloadOperational: onReloadOperational,
    reloadCatalog,
    openSection,
    focusInventoryId,
  };

  const counts: Record<MasterSection, string> = {
    teams: String(snapshot?.teams.length ?? "…"),
    responders: String(snapshot?.responders?.length ?? "…"),
    vehicles: String(snapshot?.vehicles.length ?? "…"),
    resources: String(catalog.length || "…"),
    holdings: String(snapshot?.inventory.length ?? "…"),
    stock: "",
  };
  const labels: [MasterSection, string][] = [
    ["teams", "Response Teams"],
    ["responders", "Responders & Capabilities"],
    ["vehicles", "Vehicles"],
    ["resources", "Resource Catalog"],
    ["holdings", "Inventory & Stock"],
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, minHeight: 0, flex: 1 }}>
      <div className={styles.subTabs} role="group" aria-label="Resource administration sections">
        {labels.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={styles.subTabButton}
            aria-pressed={section === key}
            onClick={() => {
              setError(null);
              setMessage(null);
              openSection(key);
            }}
          >
            {label}
            {counts[key] ? ` (${counts[key]})` : ""}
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

      <div key={section} className="rc-view-enter" style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
      {section === "teams" ? <TeamsSection ctx={ctx} /> : null}
      {section === "responders" ? <AdminRespondersSection ctx={ctx} /> : null}
      {section === "vehicles" ? <VehiclesSection ctx={ctx} /> : null}
      {section === "resources" ? <CatalogSection ctx={ctx} /> : null}
      {section === "holdings" ? <AdminInventorySection ctx={ctx} /> : null}
      </div>

      <ConfirmDialog
        request={confirmState}
        busy={busy}
        error={confirmError}
        fallbackAction={
          confirmState?.fallback && isConflictMessage(confirmError)
            ? {
                label: confirmState.fallback.label,
                run: () => {
                  const fallback = confirmState.fallback;
                  setConfirmState(null);
                  if (fallback) void run(async () => fallback.run(), "The archive action could not be completed.");
                },
              }
            : null
        }
        onCancel={() => setConfirmState(null)}
        onConfirm={() => void runConfirm()}
      />
    </div>
  );
}

function isConflictMessage(message: string | null): boolean {
  return Boolean(message && /cannot be deleted|referenced|protected|active dispatch/i.test(message));
}

/* ---------------------------------- Teams --------------------------------- */

function TeamsSection({ ctx }: { ctx: AdminSectionContext }) {
  const teams = useMemo(() => ctx.snapshot?.teams ?? [], [ctx.snapshot?.teams]);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"edit" | "create">("edit");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = teams.find((t) => t.teamId === selectedId) ?? teams[0] ?? null;
  const [form, setForm] = useState({ code: "", name: "", status: "ACTIVE", lat: "", lng: "" });
  const [errors, setErrors] = useState<FieldErrors>({});

  const original = useMemo(
    () =>
      selected
        ? {
            code: selected.teamCode,
            name: selected.teamName,
            status: selected.statusCode,
            lat: selected.baseLocation?.latitude == null ? "" : String(selected.baseLocation.latitude),
            lng: selected.baseLocation?.longitude == null ? "" : String(selected.baseLocation.longitude),
          }
        : null,
    [selected],
  );

  useEffect(() => {
    if (mode !== "edit" || !original) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setForm(original);
      setErrors({});
    });
    return () => {
      cancelled = true;
    };
  }, [mode, original]);

  const dirty = mode === "create" ? Boolean(form.code || form.name) : original !== null && JSON.stringify(form) !== JSON.stringify(original);
  const guard = useDiscardGuard(dirty);
  const visible = teams.filter((t) => matches(query, t.teamCode, t.teamName, t.statusCode));
  const dispatchDrivenStatus = mode === "edit" && form.status === "DEPLOYED";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FieldErrors = {};
    if (!form.name.trim()) nextErrors.name = "Team name is required.";
    if (mode === "create" && !/^[A-Za-z0-9][A-Za-z0-9._-]{1,127}$/.test(form.code.trim())) {
      nextErrors.code = "Use 2-128 letters, digits, dot, dash or underscore.";
    }
    const coords = parseCoordinates(form.lat, form.lng, nextErrors, "lat", "lng");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await ctx.run(async () => {
      if (mode === "create") {
        const created = await ctx.client.createAdminTeam({
          teamCode: form.code.trim(),
          teamName: form.name.trim(),
          statusCode: form.status as AdminTeamStatusCode,
          baseLatitude: coords.latitude,
          baseLongitude: coords.longitude,
        });
        await ctx.reloadOperational();
        setMode("edit");
        setSelectedId(created.teamId);
        return `Created team ${created.teamCode}.`;
      }
      if (!selected || !original) return;
      const patch: UpdateAdminTeamInput = {};
      if (form.name.trim() !== original.name) patch.teamName = form.name.trim();
      if (form.status !== original.status) patch.statusCode = form.status as AdminTeamStatusCode;
      if (form.lat !== original.lat || form.lng !== original.lng) {
        patch.baseLatitude = coords.latitude;
        patch.baseLongitude = coords.longitude;
      }
      if (Object.keys(patch).length === 0) return "No changes to save.";
      const updated = await ctx.client.updateAdminTeam(selected.teamId, patch);
      await ctx.reloadOperational();
      return `Saved team ${updated.teamCode}.`;
    }, "The team could not be saved.");
  }

  const lifecycle: LifecycleAction[] = [];
  if (mode === "edit" && selected) {
    const setStatus = (statusCode: AdminTeamStatusCode, verb: string) => async () => {
      await ctx.client.updateAdminTeam(selected.teamId, { statusCode });
      await ctx.reloadOperational();
      return `${verb} ${selected.teamCode}.`;
    };
    if (selected.statusCode === "UNAVAILABLE") {
      lifecycle.push({
        key: "reactivate",
        label: "Reactivate",
        tone: "secondary",
        description: "Return this team to Active so it appears in dispatch candidates again.",
        onRun: () => void ctx.run(setStatus("ACTIVE", "Reactivated"), "The team could not be reactivated."),
      });
    } else if (selected.statusCode === "ACTIVE") {
      lifecycle.push({
        key: "archive",
        label: "Archive (mark unavailable)",
        tone: "secondary",
        description: "Keeps history but removes the team from dispatch candidates.",
        onRun: () => void ctx.run(setStatus("UNAVAILABLE", "Archived"), "The team could not be archived."),
      });
    }
    lifecycle.push({
      key: "delete",
      label: "Delete unused team",
      tone: "danger",
      description: "Only teams with no responders, vehicles, holdings or dispatch history can be deleted.",
      onRun: () =>
        ctx.deleteRecord("team", selected.teamId, `team ${selected.teamCode}`, `This permanently removes the unused team ${selected.teamName}.`,
          {
            archive: selected.statusCode === "ACTIVE"
              ? { label: "Archive instead", run: async () => { await ctx.client.updateAdminTeam(selected.teamId, { statusCode: "UNAVAILABLE" }); await ctx.reloadOperational(); } }
              : undefined,
          }),
    });
  }

  return (
    <div className={styles.split}>
      <section className={styles.register} aria-label="Response teams register">
        <SectionHeading
          actions={
            <>
              <SearchBox value={query} onChange={setQuery} label="Search teams" />
              <button type="button" className={styles.buttonPrimary} onClick={() => guard(() => { setMode("create"); setForm({ code: "", name: "", status: "ACTIVE", lat: "", lng: "" }); setErrors({}); })}>
                <Plus size={15} aria-hidden="true" />
                Add team
              </button>
            </>
          }
        >
          Response Teams
        </SectionHeading>
        <div className={styles.tableScroll} tabIndex={0}>
          {visible.length === 0 ? (
            <div className={styles.emptyState}><p>{teams.length === 0 ? "No teams returned yet." : "No team matches the search."}</p></div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Team</th>
                  <th scope="col">Status</th>
                  <th scope="col">Available responders</th>
                  <th scope="col">Active dispatches</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((team) => {
                  const isSelected = mode === "edit" && selected?.teamId === team.teamId;
                  const choose = () => guard(() => { setMode("edit"); setSelectedId(team.teamId); });
                  return (
                    <tr key={team.teamId} data-selected={isSelected} onClick={choose}>
                      <th scope="row">
                        <button type="button" className={styles.rowButton} aria-pressed={isSelected} onClick={(e) => { e.stopPropagation(); choose(); }}>
                          <span className={styles.rowPrimary}>{team.teamCode}</span>
                          <span className={styles.rowSecondary}>{team.teamName}</span>
                        </button>
                      </th>
                      <td><StatusBadge code={team.statusCode} positive="ACTIVE" muted="UNAVAILABLE" /></td>
                      <td className={styles.numeric}>{team.availableResponderCount}</td>
                      <td className={styles.numeric}>{team.activeDispatchCount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <aside className={styles.inspector} aria-label="Team editor">
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2>{mode === "create" ? "Add response team" : selected ? `Edit team ${selected.teamCode}` : "Select a team"}</h2>
          </div>
          {mode === "create" || selected ? (
            <form className={styles.formGrid} onSubmit={(event) => void submit(event)} noValidate>
              {mode === "create" ? (
                <label className={styles.field}>
                  <span>Team code (required, unique)</span>
                  <input value={form.code} aria-invalid={Boolean(errors.code)} aria-describedby="team-code-error" onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="QC-RESCUE-01" />
                  <FieldError id="team-code-error" message={errors.code} />
                </label>
              ) : (
                <ReadOnlyField label="Team code" value={form.code} hint="Codes are fixed after creation." />
              )}
              <label className={styles.field}>
                <span>Team name (required)</span>
                <input value={form.name} aria-invalid={Boolean(errors.name)} aria-describedby="team-name-error" onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <FieldError id="team-name-error" message={errors.name} />
              </label>
              {dispatchDrivenStatus ? (
                <ReadOnlyField label="Status" value="Deployed" hint="Set by an active dispatch; changes when it ends." />
              ) : (
                <label className={styles.field}>
                  <span>Status</span>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="ACTIVE">Active</option>
                    <option value="UNAVAILABLE">Unavailable</option>
                  </select>
                </label>
              )}
              <span />
              <label className={styles.field}>
                <span>Base latitude (optional)</span>
                <input inputMode="decimal" value={form.lat} aria-invalid={Boolean(errors.lat)} aria-describedby="team-lat-error" onChange={(e) => setForm({ ...form, lat: e.target.value })} placeholder="14.6760" />
                <FieldError id="team-lat-error" message={errors.lat} />
              </label>
              <label className={styles.field}>
                <span>Base longitude (optional)</span>
                <input inputMode="decimal" value={form.lng} aria-invalid={Boolean(errors.lng)} aria-describedby="team-lng-error" onChange={(e) => setForm({ ...form, lng: e.target.value })} placeholder="121.0437" />
                <FieldError id="team-lng-error" message={errors.lng} />
              </label>
              <p className={styles.fullWidth} style={{ margin: 0, fontSize: 11.5, color: "var(--rc-text-muted)" }}>
                A base location is required for the team to appear in Oracle Spatial dispatch candidates.
              </p>
              <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                <button type="submit" className={styles.buttonPrimary} disabled={ctx.busy || (mode === "edit" && !dirty)}>
                  {ctx.busy ? "Saving…" : mode === "create" ? "Create team" : "Save changes"}
                </button>
                {mode === "create" || dirty ? (
                  <button type="button" className={styles.buttonSecondary} disabled={ctx.busy} onClick={() => { setMode("edit"); if (original) setForm(original); setErrors({}); }}>
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>
          ) : null}
        </section>
        <LifecycleCard title="Archive and delete" actions={lifecycle} busy={ctx.busy} />
      </aside>
    </div>
  );
}

/* --------------------------------- Vehicles ------------------------------- */

const DISPATCH_DRIVEN_VEHICLE = new Set(["ASSIGNED", "EN_ROUTE"]);

function VehiclesSection({ ctx }: { ctx: AdminSectionContext }) {
  const vehicles = useMemo(() => ctx.snapshot?.vehicles ?? [], [ctx.snapshot?.vehicles]);
  const teams = ctx.snapshot?.teams ?? [];
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"edit" | "create">("edit");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = vehicles.find((v) => v.vehicleId === selectedId) ?? vehicles[0] ?? null;
  const empty = { code: "", type: "", customType: "", plate: "", teamId: "", status: "AVAILABLE", capacity: "" };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const typeOptions = ctx.reference?.vehicleTypes ?? [];

  const original = useMemo(
    () =>
      selected
        ? {
            code: selected.vehicleCode,
            type: selected.vehicleType,
            customType: "",
            plate: selected.plateNumber ?? "",
            teamId: selected.teamId === null ? "" : String(selected.teamId),
            status: selected.statusCode,
            capacity: selected.capacity == null ? "" : String(selected.capacity),
          }
        : null,
    [selected],
  );

  useEffect(() => {
    if (mode !== "edit" || !original) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setForm(original);
      setErrors({});
    });
    return () => {
      cancelled = true;
    };
  }, [mode, original]);

  const dirty = mode === "create" ? Boolean(form.code || form.plate) : original !== null && JSON.stringify(form) !== JSON.stringify(original);
  const guard = useDiscardGuard(dirty);
  const visible = vehicles.filter((v) => matches(query, v.vehicleCode, v.vehicleType, v.plateNumber, v.teamName, v.teamCode));
  const statusLocked = mode === "edit" && DISPATCH_DRIVEN_VEHICLE.has(form.status);
  const knownType = typeOptions.includes(form.type);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FieldErrors = {};
    const vehicleType = form.type === OTHER ? form.customType.trim() : form.type.trim();
    if (mode === "create" && !/^[A-Za-z0-9][A-Za-z0-9._-]{1,127}$/.test(form.code.trim())) nextErrors.code = "Use 2-128 letters, digits, dot, dash or underscore.";
    if (!vehicleType) nextErrors.type = "Choose a vehicle type.";
    if (!form.plate.trim()) nextErrors.plate = "Plate number is required.";
    const capacity = parseOptionalNumber(form.capacity, "Capacity", { min: 0, integer: true });
    if (!capacity.ok) nextErrors.capacity = capacity.error;
    else if (mode === "edit" && capacity.value === null) nextErrors.capacity = "Capacity is required (use 0 if not applicable).";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !capacity.ok) return;

    await ctx.run(async () => {
      if (mode === "create") {
        const created = await ctx.client.createAdminVehicle({
          vehicleCode: form.code.trim(),
          vehicleType,
          plateNumber: form.plate.trim(),
          teamId: form.teamId ? Number(form.teamId) : null,
          statusCode: form.status as AdminVehicleStatusCode,
          ...(capacity.value !== null ? { capacity: capacity.value } : {}),
        });
        await ctx.reloadOperational();
        setMode("edit");
        setSelectedId(created.vehicleId);
        return `Created vehicle ${created.vehicleCode}.`;
      }
      if (!selected || !original) return;
      const patch: UpdateAdminVehicleInput = {};
      if (vehicleType !== original.type) patch.vehicleType = vehicleType;
      if (form.plate.trim() !== original.plate) patch.plateNumber = form.plate.trim();
      if (form.teamId !== original.teamId) patch.teamId = form.teamId ? Number(form.teamId) : null;
      if (form.status !== original.status) patch.statusCode = form.status as AdminVehicleStatusCode;
      if (form.capacity !== original.capacity && capacity.value !== null) patch.capacity = capacity.value;
      if (Object.keys(patch).length === 0) return "No changes to save.";
      const updated = await ctx.client.updateAdminVehicle(selected.vehicleId, patch);
      await ctx.reloadOperational();
      return `Saved vehicle ${updated.vehicleCode}.`;
    }, "The vehicle could not be saved.");
  }

  const lifecycle: LifecycleAction[] = [];
  if (mode === "edit" && selected && !DISPATCH_DRIVEN_VEHICLE.has(selected.statusCode)) {
    const update = (patch: UpdateAdminVehicleInput, done: string) => async () => {
      await ctx.client.updateAdminVehicle(selected.vehicleId, patch);
      await ctx.reloadOperational();
      return done;
    };
    if (selected.statusCode === "OUT_OF_SERVICE") {
      lifecycle.push({ key: "restore", label: "Return to service", tone: "secondary", description: "Mark the vehicle Available for dispatch again.", onRun: () => void ctx.run(update({ statusCode: "AVAILABLE" }, `${selected.vehicleCode} returned to service.`), "The vehicle could not be updated.") });
    } else {
      lifecycle.push({ key: "archive", label: "Mark out of service", tone: "secondary", description: "Archives the vehicle while keeping its dispatch history.", onRun: () => void ctx.run(update({ statusCode: "OUT_OF_SERVICE" }, `${selected.vehicleCode} marked out of service.`), "The vehicle could not be archived.") });
    }
    if (selected.teamId !== null) {
      lifecycle.push({ key: "unassign", label: "Unassign from team", tone: "secondary", description: `Removes the link to ${selected.teamCode ?? selected.teamName ?? "its team"}; the vehicle record stays.`, onRun: () => void ctx.run(update({ teamId: null }, `${selected.vehicleCode} unassigned from its team.`), "The vehicle could not be unassigned.") });
    }
    lifecycle.push({
      key: "delete",
      label: "Delete unused vehicle",
      tone: "danger",
      description: "Only vehicles that never appeared on a dispatch can be deleted.",
      onRun: () =>
        ctx.deleteRecord("vehicle", selected.vehicleId, `vehicle ${selected.vehicleCode}`, "This permanently removes the unused vehicle record.",
          { archive: selected.statusCode !== "OUT_OF_SERVICE" ? { label: "Mark out of service instead", run: async () => { await ctx.client.updateAdminVehicle(selected.vehicleId, { statusCode: "OUT_OF_SERVICE" }); await ctx.reloadOperational(); } } : undefined }),
    });
  }

  return (
    <div className={styles.split}>
      <section className={styles.register} aria-label="Vehicles register">
        <SectionHeading
          actions={
            <>
              <SearchBox value={query} onChange={setQuery} label="Search vehicles" />
              <button type="button" className={styles.buttonPrimary} onClick={() => guard(() => { setMode("create"); setForm({ ...empty, type: typeOptions[0] ?? OTHER }); setErrors({}); })}>
                <Plus size={15} aria-hidden="true" />
                Add vehicle
              </button>
            </>
          }
        >
          Vehicles
        </SectionHeading>
        <div className={styles.tableScroll} tabIndex={0}>
          {visible.length === 0 ? (
            <div className={styles.emptyState}><p>{vehicles.length === 0 ? "No vehicles returned yet." : "No vehicle matches the search."}</p></div>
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
                {visible.map((vehicle) => {
                  const isSelected = mode === "edit" && selected?.vehicleId === vehicle.vehicleId;
                  const choose = () => guard(() => { setMode("edit"); setSelectedId(vehicle.vehicleId); });
                  return (
                    <tr key={vehicle.vehicleId} data-selected={isSelected} onClick={choose}>
                      <th scope="row">
                        <button type="button" className={styles.rowButton} aria-pressed={isSelected} onClick={(e) => { e.stopPropagation(); choose(); }}>
                          <span className={styles.rowPrimary}>{vehicle.vehicleCode}</span>
                          <span className={styles.rowSecondary}>{vehicle.vehicleType}</span>
                        </button>
                      </th>
                      <td className={styles.numeric}>{vehicle.plateNumber ?? "Not recorded"}</td>
                      <td>{vehicle.teamCode ?? vehicle.teamName ?? (vehicle.teamId ? `Team #${vehicle.teamId}` : "Unassigned")}</td>
                      <td><StatusBadge code={vehicle.statusCode} positive="AVAILABLE" muted="OUT_OF_SERVICE" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <aside className={styles.inspector} aria-label="Vehicle editor">
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2>{mode === "create" ? "Add vehicle" : selected ? `Edit vehicle ${selected.vehicleCode}` : "Select a vehicle"}</h2>
          </div>
          {mode === "create" || selected ? (
            <form className={styles.formGrid} onSubmit={(event) => void submit(event)} noValidate>
              {mode === "create" ? (
                <label className={styles.field}>
                  <span>Vehicle code (required, unique)</span>
                  <input value={form.code} aria-invalid={Boolean(errors.code)} aria-describedby="veh-code-error" onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="QC-AMB-07" />
                  <FieldError id="veh-code-error" message={errors.code} />
                </label>
              ) : (
                <ReadOnlyField label="Vehicle code" value={form.code} hint="Codes are fixed after creation." />
              )}
              <label className={styles.field}>
                <span>Plate number (required, unique)</span>
                <input value={form.plate} aria-invalid={Boolean(errors.plate)} aria-describedby="veh-plate-error" onChange={(e) => setForm({ ...form, plate: e.target.value.toUpperCase() })} />
                <FieldError id="veh-plate-error" message={errors.plate} />
              </label>
              <label className={styles.field}>
                <span>Vehicle type</span>
                <select value={knownType || form.type === OTHER ? form.type : OTHER} onChange={(e) => setForm({ ...form, type: e.target.value, customType: e.target.value === OTHER ? form.type : "" })} aria-describedby="veh-type-error">
                  {typeOptions.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                  <option value={OTHER}>Other type…</option>
                </select>
                <FieldError id="veh-type-error" message={errors.type} />
              </label>
              {form.type === OTHER || (!knownType && form.type) ? (
                <label className={styles.field}>
                  <span>Other vehicle type</span>
                  <input value={form.type === OTHER ? form.customType : form.type} onChange={(e) => setForm({ ...form, type: OTHER, customType: e.target.value })} placeholder="e.g. Command support van" />
                </label>
              ) : (
                <span />
              )}
              <label className={styles.field}>
                <span>Assigned team</span>
                <select value={form.teamId} onChange={(e) => setForm({ ...form, teamId: e.target.value })}>
                  <option value="">Unassigned</option>
                  {teams.map((t) => (
                    <option key={t.teamId} value={t.teamId}>
                      {t.teamCode} · {t.teamName}{t.statusCode !== "ACTIVE" ? ` (${humanizeCode(t.statusCode)})` : ""}
                    </option>
                  ))}
                </select>
              </label>
              {statusLocked ? (
                <ReadOnlyField label="Status" value={humanizeCode(form.status)} hint="Set by an active dispatch." />
              ) : (
                <label className={styles.field}>
                  <span>Status</span>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="AVAILABLE">Available</option>
                    <option value="MAINTENANCE">Maintenance (temporary)</option>
                    <option value="OUT_OF_SERVICE">Out of service (archived)</option>
                  </select>
                </label>
              )}
              <label className={styles.field}>
                <span>Capacity (persons){mode === "create" ? " · defaults to 0" : ""}</span>
                <input type="number" min={0} step={1} inputMode="numeric" value={form.capacity} aria-invalid={Boolean(errors.capacity)} aria-describedby="veh-cap-error" onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
                <FieldError id="veh-cap-error" message={errors.capacity} />
              </label>
              <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                <button type="submit" className={styles.buttonPrimary} disabled={ctx.busy || (mode === "edit" && !dirty)}>
                  {ctx.busy ? "Saving…" : mode === "create" ? "Create vehicle" : "Save changes"}
                </button>
                {mode === "create" || dirty ? (
                  <button type="button" className={styles.buttonSecondary} disabled={ctx.busy} onClick={() => { setMode("edit"); if (original) setForm(original); setErrors({}); }}>
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>
          ) : null}
        </section>
        <LifecycleCard title="Archive, unassign and delete" actions={lifecycle} busy={ctx.busy} />
      </aside>
    </div>
  );
}

/* ------------------------------ Resource catalog -------------------------- */

export function autoResourceCode(name: string): string {
  const slug = name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `RES-${slug || "ITEM"}-${suffix}`;
}

function CatalogSection({ ctx }: { ctx: AdminSectionContext }) {
  const catalog = ctx.catalog;
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"edit" | "create">("edit");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = catalog.find((r) => r.resourceId === selectedId) ?? catalog[0] ?? null;
  const empty = { code: "", name: "", category: "MEDICAL", unit: "PIECE", customUnit: "", minimum: "0" };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const units = ctx.reference?.unitsOfMeasure ?? ["PIECE"];
  const holdingCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of ctx.snapshot?.inventory ?? []) map.set(row.resourceCode, (map.get(row.resourceCode) ?? 0) + 1);
    return map;
  }, [ctx.snapshot?.inventory]);

  const original = useMemo(
    () =>
      selected
        ? { code: selected.resourceCode, name: selected.resourceName, category: selected.categoryCode, unit: selected.unitOfMeasure, customUnit: "", minimum: String(selected.minimumStock ?? 0) }
        : null,
    [selected],
  );

  useEffect(() => {
    if (mode !== "edit" || !original) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setForm(original);
      setErrors({});
    });
    return () => {
      cancelled = true;
    };
  }, [mode, original]);

  const dirty = mode === "create" ? Boolean(form.code || form.name) : original !== null && JSON.stringify(form) !== JSON.stringify(original);
  const guard = useDiscardGuard(dirty);
  const visible = catalog.filter((r) => matches(query, r.resourceCode, r.resourceName, r.categoryCode));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FieldErrors = {};
    const unit = (form.unit === OTHER ? form.customUnit : form.unit).trim().toUpperCase();
    // A blank code is generated from the name so adding an item takes one field.
    const resourceCode = form.code.trim() || autoResourceCode(form.name);
    if (mode === "create" && !/^[A-Za-z0-9][A-Za-z0-9._-]{1,127}$/.test(resourceCode)) nextErrors.code = "Use 2-128 letters, digits, dot, dash or underscore.";
    if (!form.name.trim()) nextErrors.name = "Resource name is required.";
    if (!unit) nextErrors.unit = "Choose a unit of measure.";
    const minimum = parseOptionalNumber(form.minimum, "Minimum stock", { min: 0 });
    if (!minimum.ok) nextErrors.minimum = minimum.error;
    else if (minimum.value === null) nextErrors.minimum = "Minimum stock is required (use 0 for none).";
    else if (Math.round(minimum.value * 100) !== minimum.value * 100) nextErrors.minimum = "Use at most 2 decimal places.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !minimum.ok || minimum.value === null) return;
    const minimumStock = minimum.value;

    await ctx.run(async () => {
      if (mode === "create") {
        const created = await ctx.client.createAdminResource({
          resourceCode,
          resourceName: form.name.trim(),
          categoryCode: form.category as AdminResourceCategoryCode,
          unitOfMeasure: unit,
          minimumStock,
          isActive: true,
        });
        await ctx.reloadCatalog();
        setMode("edit");
        setSelectedId(created.resourceId);
        return `Created catalog item ${created.resourceCode}. Add an inventory holding to make it available for operations.`;
      }
      if (!selected || !original) return;
      const patch: UpdateAdminResourceInput = {};
      if (form.name.trim() !== original.name) patch.resourceName = form.name.trim();
      if (form.category !== original.category) patch.categoryCode = form.category as AdminResourceCategoryCode;
      if (unit !== original.unit) patch.unitOfMeasure = unit;
      if (minimumStock !== Number(original.minimum)) patch.minimumStock = minimumStock;
      if (Object.keys(patch).length === 0) return "No changes to save.";
      const updated = await ctx.client.updateAdminResource(selected.resourceId, patch);
      await Promise.all([ctx.reloadCatalog(), ctx.reloadOperational()]);
      return `Saved ${updated.resourceCode}.`;
    }, "The catalog item could not be saved.");
  }

  const lifecycle: LifecycleAction[] = [];
  if (mode === "edit" && selected) {
    const setActive = (isActive: boolean) => async () => {
      await ctx.client.updateAdminResource(selected.resourceId, { isActive });
      await Promise.all([ctx.reloadCatalog(), ctx.reloadOperational()]);
      return `${selected.resourceCode} ${isActive ? "reactivated" : "deactivated"}.`;
    };
    lifecycle.push(
      selected.isActive
        ? { key: "archive", label: "Deactivate", tone: "secondary", description: "Hides the item from new holdings and allocations; history stays.", onRun: () => void ctx.run(setActive(false), "The item could not be deactivated.") }
        : { key: "restore", label: "Reactivate", tone: "secondary", description: "Makes the item selectable for holdings and allocations again.", onRun: () => void ctx.run(setActive(true), "The item could not be reactivated.") },
    );
    lifecycle.push({
      key: "delete",
      label: "Delete unused item",
      tone: "danger",
      description: `Deletes the item with its holdings and stock${holdingCounts.get(selected.resourceCode) ? ` (${holdingCounts.get(selected.resourceCode)} holding${holdingCounts.get(selected.resourceCode) === 1 ? "" : "s"})` : ""}. Items already sent on a dispatch are kept; deactivate those instead.`,
      onRun: () =>
        ctx.deleteRecord("resource", selected.resourceId, selected.resourceCode, `This permanently removes ${selected.resourceName}, its holdings and their stock.`,
          { archive: selected.isActive ? { label: "Deactivate instead", run: async () => { await ctx.client.updateAdminResource(selected.resourceId, { isActive: false }); await ctx.reloadCatalog(); } } : undefined }),
    });
  }

  return (
    <div className={styles.split}>
      <section className={styles.register} aria-label="Resource catalog register">
        <SectionHeading
          actions={
            <>
              <SearchBox value={query} onChange={setQuery} label="Search catalog" />
              <button type="button" className={styles.buttonPrimary} onClick={() => guard(() => { setMode("create"); setForm(empty); setErrors({}); })}>
                <Plus size={15} aria-hidden="true" />
                Add item
              </button>
            </>
          }
        >
          Resource Catalog
        </SectionHeading>
        <div className={styles.tableScroll} tabIndex={0}>
          {catalog.length === 0 ? (
            <div className={styles.emptyState}><p>Loading resource definitions…</p></div>
          ) : visible.length === 0 ? (
            <div className={styles.emptyState}><p>No catalog item matches the search.</p></div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Resource</th>
                  <th scope="col">Category</th>
                  <th scope="col">Unit</th>
                  <th scope="col">Min. stock</th>
                  <th scope="col">Holdings</th>
                  <th scope="col">State</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => {
                  const isSelected = mode === "edit" && selected?.resourceId === item.resourceId;
                  const choose = () => guard(() => { setMode("edit"); setSelectedId(item.resourceId); });
                  return (
                    <tr key={item.resourceId} data-selected={isSelected} onClick={choose}>
                      <th scope="row">
                        <button type="button" className={styles.rowButton} aria-pressed={isSelected} onClick={(e) => { e.stopPropagation(); choose(); }}>
                          <span className={styles.rowPrimary}>{item.resourceCode}</span>
                          <span className={styles.rowSecondary}>{item.resourceName}</span>
                        </button>
                      </th>
                      <td>{humanizeCode(item.categoryCode)}</td>
                      <td>{humanizeCode(item.unitOfMeasure)}</td>
                      <td className={styles.numeric}>{item.minimumStock}</td>
                      <td className={styles.numeric}>{holdingCounts.get(item.resourceCode) ?? 0}</td>
                      <td><span className={`${styles.badge} ${item.isActive ? styles.badgeActive : styles.badgeDisabled}`}>{item.isActive ? "Active" : "Inactive"}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <aside className={styles.inspector} aria-label="Catalog editor">
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2>{mode === "create" ? "Add catalog item" : selected ? `Edit catalog item ${selected.resourceCode}` : "Select an item"}</h2>
          </div>
          {mode === "create" || selected ? (
            <form className={styles.formGrid} onSubmit={(event) => void submit(event)} noValidate>
              {mode === "create" ? (
                <label className={styles.field}>
                  <span>Resource code (optional, generated from name)</span>
                  <input value={form.code} aria-invalid={Boolean(errors.code)} aria-describedby="res-code-error" onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="RES-LIFE-VEST" />
                  <FieldError id="res-code-error" message={errors.code} />
                </label>
              ) : (
                <ReadOnlyField label="Resource code" value={form.code} hint="Codes are fixed after creation." />
              )}
              <label className={styles.field}>
                <span>Resource name (required)</span>
                <input value={form.name} aria-invalid={Boolean(errors.name)} aria-describedby="res-name-error" onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <FieldError id="res-name-error" message={errors.name} />
              </label>
              <label className={styles.field}>
                <span>Category</span>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat} value={cat}>{humanizeCode(cat)}</option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                <span>Unit of measure</span>
                <select value={units.includes(form.unit) || form.unit === OTHER ? form.unit : OTHER} onChange={(e) => setForm({ ...form, unit: e.target.value, customUnit: "" })} aria-describedby="res-unit-error">
                  {units.map((u) => (
                    <option key={u} value={u}>{humanizeCode(u)}</option>
                  ))}
                  <option value={OTHER}>Other unit…</option>
                </select>
                <FieldError id="res-unit-error" message={errors.unit} />
              </label>
              {form.unit === OTHER || !units.includes(form.unit) ? (
                <label className={styles.field}>
                  <span>Other unit</span>
                  <input value={form.unit === OTHER ? form.customUnit : form.unit} onChange={(e) => setForm({ ...form, unit: OTHER, customUnit: e.target.value.toUpperCase() })} placeholder="e.g. ROLL" />
                </label>
              ) : null}
              <label className={styles.field}>
                <span>Minimum stock (reorder level)</span>
                <input type="number" min={0} step="0.01" inputMode="decimal" value={form.minimum} aria-invalid={Boolean(errors.minimum)} aria-describedby="res-min-error" onChange={(e) => setForm({ ...form, minimum: e.target.value })} />
                <FieldError id="res-min-error" message={errors.minimum} />
              </label>
              <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                <button type="submit" className={styles.buttonPrimary} disabled={ctx.busy || (mode === "edit" && !dirty)}>
                  {ctx.busy ? "Saving…" : mode === "create" ? "Create item" : "Save changes"}
                </button>
                {mode === "create" || dirty ? (
                  <button type="button" className={styles.buttonSecondary} disabled={ctx.busy} onClick={() => { setMode("edit"); if (original) setForm(original); setErrors({}); }}>
                    Cancel
                  </button>
                ) : null}
                {mode === "edit" && selected?.isActive ? (
                  <button type="button" className={styles.buttonSecondary} onClick={() => ctx.openSection("holdings")}>
                    Manage holdings
                  </button>
                ) : null}
              </div>
            </form>
          ) : null}
        </section>
        <LifecycleCard title="Archive and delete" actions={lifecycle} busy={ctx.busy} />
      </aside>
    </div>
  );
}

export function StatusBadge({ code, positive, muted }: { code: string; positive: string; muted?: string }) {
  const tone = code === positive ? styles.badgeActive : code === muted ? styles.badgeDisabled : styles.badgeWarning;
  return <span className={`${styles.badge} ${tone}`}>{humanizeCode(code)}</span>;
}
