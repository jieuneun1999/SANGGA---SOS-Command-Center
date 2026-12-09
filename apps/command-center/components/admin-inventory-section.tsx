"use client";

import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { formatManilaDateTime, formatQuantity, humanizeCode } from "../lib/display-format";
import type { AdminHolderType, InventoryMovementRecord, OperationalInventory } from "../lib/operational-types";

import { FieldError, LifecycleCard, SearchBox, SectionHeading, errorMessage, matches, type FieldErrors, type LifecycleAction } from "./admin-master-shared";
import type { AdminSectionContext } from "./admin-resources-panel";
import styles from "./admin-workspace.module.css";

function holdingLabel(row: OperationalInventory): string {
  return `#${row.inventoryId} · ${row.resourceName} @ ${row.holderCode ?? row.holderName}`;
}

function QuantityFacts({ row }: { row: OperationalInventory }) {
  const unit = row.unitOfMeasure;
  return (
    <dl style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, margin: 0 }}>
      {(
        [
          ["On hand", row.quantityOnHand],
          ["Reserved", row.quantityReserved],
          ["Available", row.availableQuantity],
        ] as const
      ).map(([label, value]) => (
        <div key={label} style={{ border: "1px solid var(--dashboard-border)", borderRadius: 6, padding: "8px 10px" }}>
          <dt style={{ fontSize: 11, color: "var(--rc-text-muted)" }}>{label}</dt>
          <dd style={{ margin: 0, fontSize: 16, fontVariantNumeric: "tabular-nums" }}>{formatQuantity(value, unit)}</dd>
        </div>
      ))}
    </dl>
  );
}

function useMovements(ctx: AdminSectionContext, inventoryId: number | null, version: string) {
  const [state, setState] = useState<{ id: number | null; rows: InventoryMovementRecord[] | null; error: string | null }>({ id: null, rows: null, error: null });
  useEffect(() => {
    if (inventoryId === null) return;
    let cancelled = false;
    void ctx.client
      .fetchInventoryMovements(inventoryId)
      .then((rows) => !cancelled && setState({ id: inventoryId, rows, error: null }))
      .catch((error) => !cancelled && setState({ id: inventoryId, rows: null, error: errorMessage(error, "Movement history could not be loaded.") }));
    return () => {
      cancelled = true;
    };
  }, [ctx.client, inventoryId, version]);
  return state.id === inventoryId ? state : { id: inventoryId, rows: null, error: null };
}

function MovementHistory({ ctx, row }: { ctx: AdminSectionContext; row: OperationalInventory }) {
  const { rows, error } = useMovements(ctx, row.inventoryId, `${row.quantityOnHand}/${row.quantityReserved}`);
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <strong style={{ fontSize: 12.5, fontWeight: 500 }}>Recent stock movements</strong>
      {error ? <p role="alert" style={{ margin: 0, fontSize: 12 }}>{error}</p> : null}
      {rows === null && !error ? <p style={{ margin: 0, fontSize: 12, color: "var(--rc-text-muted)" }}>Loading…</p> : null}
      {rows && rows.length === 0 ? <p style={{ margin: 0, fontSize: 12, color: "var(--rc-text-muted)" }}>No movements recorded for this holding.</p> : null}
      {rows && rows.length > 0 ? (
        <table className={styles.table} style={{ fontSize: 12 }}>
          <thead>
            <tr>
              <th scope="col">When (Manila)</th>
              <th scope="col">Type</th>
              <th scope="col">Qty</th>
              <th scope="col">By</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 8).map((m) => (
              <tr key={m.movementId} style={{ cursor: "default" }}>
                <td title={m.movedAt ?? undefined}>{formatManilaDateTime(m.movedAt)}</td>
                <td title={m.movementReference}>{m.movementTypeLabel ?? humanizeCode(m.movementTypeCode)}</td>
                <td className={styles.numeric}>{m.quantity}</td>
                <td>{m.movedByUsername ?? "System"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}

/* ------------------------------ Inventory holdings ------------------------- */

export function AdminInventorySection({ ctx }: { ctx: AdminSectionContext }) {
  const inventory = useMemo(() => ctx.snapshot?.inventory ?? [], [ctx.snapshot?.inventory]);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(ctx.focusInventoryId);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<{ resourceId: string; holderType: AdminHolderType; holderId: string }>({ resourceId: "", holderType: "TEAM", holderId: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const selected = inventory.find((r) => r.inventoryId === selectedId) ?? inventory[0] ?? null;
  const visible = inventory.filter((r) => matches(query, r.inventoryId, r.resourceCode, r.resourceName, r.holderCode, r.holderName));
  const activeResources = ctx.catalog.filter((r) => r.isActive);
  const teams = ctx.snapshot?.teams ?? [];
  const centers = ctx.reference?.evacuationCenters ?? [];
  const holderOptions =
    form.holderType === "TEAM"
      ? teams.map((t) => ({ id: t.teamId, code: t.teamCode, label: `${t.teamCode} · ${t.teamName}` }))
      : centers.map((c) => ({ id: c.evacuationCenterId, code: c.centerCode, label: `${c.centerCode} · ${c.centerName}` }));
  const chosenResource = ctx.catalog.find((r) => String(r.resourceId) === form.resourceId);
  const chosenHolder = holderOptions.find((h) => String(h.id) === form.holderId);
  const duplicate = chosenResource && chosenHolder ? inventory.find((r) => r.resourceCode === chosenResource.resourceCode && r.holderCode === chosenHolder.code) : undefined;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FieldErrors = {};
    if (!form.resourceId) nextErrors.resourceId = "Choose an active catalog item.";
    if (!form.holderId) nextErrors.holderId = "Choose who holds the stock.";
    if (duplicate) nextErrors.holderId = `This holder already has holding #${duplicate.inventoryId} for this item.`;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    await ctx.run(async () => {
      const created = await ctx.client.createAdminHolding({ resourceId: Number(form.resourceId), holderType: form.holderType, holderId: Number(form.holderId) });
      await ctx.reloadOperational();
      setCreating(false);
      setSelectedId(created.inventoryId);
      return `Created empty holding #${created.inventoryId}. Record its initial stock with a Receive movement.`;
    }, "The inventory holding could not be created.");
  }

  const lifecycle: LifecycleAction[] = [];
  if (selected && !creating) {
    const empty = selected.quantityOnHand === 0 && selected.quantityReserved === 0;
    lifecycle.push({
      key: "delete",
      label: "Delete empty holding",
      tone: "danger",
      blocked: !empty,
      description: empty
        ? "Removes this holding if it never recorded a stock movement or allocation."
        : `Not deletable while ${formatQuantity(selected.quantityOnHand, selected.unitOfMeasure)} is on hand${selected.quantityReserved ? ` and ${formatQuantity(selected.quantityReserved, selected.unitOfMeasure)} reserved` : ""}. Issue or transfer the stock first.`,
      onRun: () => ctx.deleteRecord("holding", selected.inventoryId, `holding #${selected.inventoryId}`, `This permanently removes the empty ${selected.resourceName} holding at ${selected.holderName}.`),
    });
  }

  return (
    <div className={styles.split}>
      <section className={styles.register} aria-label="Inventory holdings register">
        <SectionHeading
          actions={
            <>
              <SearchBox value={query} onChange={setQuery} label="Search item or holder" />
              <button type="button" className={styles.buttonPrimary} onClick={() => { setCreating(true); setErrors({}); setForm({ resourceId: "", holderType: "TEAM", holderId: "" }); }}>
                <Plus size={15} aria-hidden="true" />
                Add holding
              </button>
            </>
          }
        >
          Inventory Holdings
        </SectionHeading>
        <div className={styles.tableScroll} tabIndex={0}>
          {visible.length === 0 ? (
            <div className={styles.emptyState}><p>{inventory.length === 0 ? "No inventory holdings returned." : "No holding matches the search."}</p></div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Holder</th>
                  <th scope="col">On hand</th>
                  <th scope="col">Reserved</th>
                  <th scope="col">Available</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const isSelected = !creating && selected?.inventoryId === row.inventoryId;
                  const choose = () => { setCreating(false); setSelectedId(row.inventoryId); };
                  return (
                    <tr key={row.inventoryId} data-selected={isSelected} onClick={choose}>
                      <th scope="row">
                        <button type="button" className={styles.rowButton} aria-pressed={isSelected} onClick={(e) => { e.stopPropagation(); choose(); }}>
                          <span className={styles.rowPrimary}>{row.resourceName}</span>
                          <span className={styles.rowSecondary}>#{row.inventoryId} · {row.resourceCode} · {humanizeCode(row.unitOfMeasure, "unit")}</span>
                        </button>
                      </th>
                      <td>
                        <span className={styles.rowPrimary} style={{ display: "block" }}>{row.holderCode ?? row.holderName}</span>
                        <span className={styles.rowSecondary}>{humanizeCode(row.holderType, "Holder")}</span>
                      </td>
                      <td className={styles.numeric}>{row.quantityOnHand}</td>
                      <td className={styles.numeric}>{row.quantityReserved}</td>
                      <td className={styles.numeric}>{row.availableQuantity}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <aside className={styles.inspector} aria-label="Holding details">
        {creating ? (
          <section className={styles.card}>
            <div className={styles.cardHeader}><h2>Add inventory holding</h2></div>
            <form className={styles.formGrid} onSubmit={(event) => void submit(event)} noValidate>
              <label className={`${styles.field} ${styles.fullWidth}`}>
                <span>Catalog item (active only)</span>
                <select value={form.resourceId} onChange={(e) => setForm({ ...form, resourceId: e.target.value })} aria-describedby="hold-res-error">
                  <option value="">Choose an item…</option>
                  {activeResources.map((r) => (
                    <option key={r.resourceId} value={r.resourceId}>{r.resourceCode} · {r.resourceName} ({humanizeCode(r.unitOfMeasure)})</option>
                  ))}
                </select>
                <FieldError id="hold-res-error" message={errors.resourceId} />
              </label>
              <label className={styles.field}>
                <span>Holder type</span>
                <select value={form.holderType} onChange={(e) => setForm({ ...form, holderType: e.target.value as AdminHolderType, holderId: "" })}>
                  <option value="TEAM">Response team</option>
                  <option value="EVACUATION_CENTER">Evacuation center</option>
                </select>
              </label>
              <label className={styles.field}>
                <span>{form.holderType === "TEAM" ? "Team" : "Evacuation center"}</span>
                <select value={form.holderId} onChange={(e) => setForm({ ...form, holderId: e.target.value })} aria-describedby="hold-holder-error">
                  <option value="">Choose…</option>
                  {holderOptions.map((h) => (
                    <option key={h.id} value={h.id}>{h.label}</option>
                  ))}
                </select>
                <FieldError id="hold-holder-error" message={errors.holderId ?? (duplicate ? `Already held as #${duplicate.inventoryId}.` : undefined)} />
              </label>
              <p className={styles.fullWidth} style={{ margin: 0, fontSize: 12, color: "var(--rc-text-muted)" }}>
                Holdings start at zero. Initial stock is recorded as an audited Receive movement, never typed in directly.
              </p>
              <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                <button type="submit" className={styles.buttonPrimary} disabled={ctx.busy || Boolean(duplicate)}>{ctx.busy ? "Creating…" : "Create holding"}</button>
                <button type="button" className={styles.buttonSecondary} disabled={ctx.busy} onClick={() => setCreating(false)}>Cancel</button>
              </div>
            </form>
          </section>
        ) : selected ? (
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>Holding #{selected.inventoryId}</h2>
            </div>
            <div style={{ display: "grid", gap: 12, padding: "4px 16px 16px" }}>
              <p style={{ margin: 0, fontSize: 13 }}>
                <strong style={{ fontWeight: 500 }}>{selected.resourceName}</strong> ({selected.resourceCode}) held by{" "}
                <strong style={{ fontWeight: 500 }}>{selected.holderName}</strong> · {humanizeCode(selected.holderType, "holder")}
              </p>
              <QuantityFacts row={selected} />
              <div className={styles.actionsRow}>
                <button type="button" className={styles.buttonSecondary} onClick={() => ctx.openSection("stock", selected.inventoryId)}>Record stock movement</button>
              </div>
              <MovementHistory ctx={ctx} row={selected} />
            </div>
          </section>
        ) : null}
        <LifecycleCard title="Delete" actions={lifecycle} busy={ctx.busy} />
      </aside>
    </div>
  );
}

/* -------------------------------- Stock movements -------------------------- */

type StockMode = "receive" | "issue" | "transfer";

export function AdminStockSection({ ctx }: { ctx: AdminSectionContext }) {
  const inventory = useMemo(() => ctx.snapshot?.inventory ?? [], [ctx.snapshot?.inventory]);
  const [mode, setMode] = useState<StockMode>("receive");
  const [filter, setFilter] = useState("");
  const [sourceId, setSourceId] = useState<string>(ctx.focusInventoryId ? String(ctx.focusInventoryId) : "");
  const [destId, setDestId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [reference, setReference] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const source = inventory.find((r) => String(r.inventoryId) === sourceId) ?? null;
  const sourceOptions = inventory.filter((r) => String(r.inventoryId) === sourceId || matches(filter, r.inventoryId, r.resourceCode, r.resourceName, r.holderCode, r.holderName));
  const destinations = source ? inventory.filter((r) => r.resourceCode === source.resourceCode && r.inventoryId !== source.inventoryId) : [];
  const effectiveDestId = destinations.some((d) => String(d.inventoryId) === destId) ? destId : "";
  const destination = destinations.find((d) => String(d.inventoryId) === effectiveDestId) ?? null;
  const maxOut = source ? source.availableQuantity : 0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FieldErrors = {};
    const qty = Number(quantity);
    if (!source) nextErrors.source = "Choose an inventory holding.";
    if (!quantity.trim() || !Number.isFinite(qty) || qty <= 0) nextErrors.quantity = "Enter a quantity greater than zero.";
    else if (Math.round(qty * 100) !== qty * 100) nextErrors.quantity = "Use at most 2 decimal places.";
    else if (mode !== "receive" && source && qty > maxOut) nextErrors.quantity = `Only ${formatQuantity(maxOut, source.unitOfMeasure)} is available (reserved stock cannot be moved).`;
    if (mode === "transfer" && !destination) nextErrors.dest = "Choose a destination holding of the same item.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !source) return;
    const ref = reference.trim() || undefined;
    const ok = await ctx.run(async () => {
      if (mode === "receive") {
        await ctx.client.receiveResourceStock({ inventoryId: source.inventoryId, quantity: qty, movementReference: ref });
        await ctx.reloadOperational();
        return `Received ${formatQuantity(qty, source.unitOfMeasure)} into ${holdingLabel(source)}.`;
      }
      if (mode === "issue") {
        await ctx.client.issueResourceStock({ inventoryId: source.inventoryId, quantity: qty, movementReference: ref });
        await ctx.reloadOperational();
        return `Issued ${formatQuantity(qty, source.unitOfMeasure)} from ${holdingLabel(source)}.`;
      }
      if (!destination) return;
      await ctx.client.transferResourceStock({ sourceInventoryId: source.inventoryId, destinationInventoryId: destination.inventoryId, quantity: qty, transferReference: ref });
      await ctx.reloadOperational();
      return `Transferred ${formatQuantity(qty, source.unitOfMeasure)} from ${source.holderCode ?? source.holderName} to ${destination.holderCode ?? destination.holderName} in one Oracle transaction.`;
    }, "The stock movement was not recorded.");
    if (ok) {
      setQuantity("");
      setReference("");
    }
  }

  return (
    <div className={styles.split}>
      <section className={styles.register} aria-label="Stock movement form">
        <SectionHeading>Record a stock movement</SectionHeading>
        <div className={styles.subTabs} role="group" aria-label="Movement type" style={{ padding: "0 16px" }}>
          {(
            [
              ["receive", "Receive"],
              ["issue", "Issue"],
              ["transfer", "Transfer"],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" className={styles.subTabButton} aria-pressed={mode === key} onClick={() => { setMode(key); setErrors({}); }}>
              {label}
            </button>
          ))}
        </div>
        <form className={styles.formGrid} onSubmit={(event) => void submit(event)} noValidate>
          <SearchBox value={filter} onChange={setFilter} label="Filter holdings by item or holder" />
          <span />
          <label className={`${styles.field} ${styles.fullWidth}`}>
            <span>{mode === "transfer" ? "From holding" : mode === "receive" ? "Into holding" : "From holding"}</span>
            <select value={sourceId} onChange={(e) => { setSourceId(e.target.value); setDestId(""); }} aria-describedby="stock-src-error">
              <option value="">Choose a holding…</option>
              {sourceOptions.map((row) => (
                <option key={row.inventoryId} value={row.inventoryId}>
                  {holdingLabel(row)} · available {row.availableQuantity}
                </option>
              ))}
            </select>
            <FieldError id="stock-src-error" message={errors.source} />
          </label>
          {mode === "transfer" ? (
            <label className={`${styles.field} ${styles.fullWidth}`}>
              <span>To holding (same item, other holder)</span>
              {source && destinations.length === 0 ? (
                <span role="status" style={{ fontSize: 12.5 }}>
                  No other holding of {source.resourceCode} exists.{" "}
                  <button type="button" className={styles.buttonSecondary} onClick={() => ctx.openSection("holdings")}>Create a holding</button>
                </span>
              ) : (
                <select value={effectiveDestId} onChange={(e) => setDestId(e.target.value)} disabled={!source} aria-describedby="stock-dst-error">
                  <option value="">{source ? "Choose a destination…" : "Choose the source first"}</option>
                  {destinations.map((row) => (
                    <option key={row.inventoryId} value={row.inventoryId}>
                      #{row.inventoryId} · {row.holderCode ?? row.holderName} · on hand {row.quantityOnHand}
                    </option>
                  ))}
                </select>
              )}
              <FieldError id="stock-dst-error" message={errors.dest} />
            </label>
          ) : null}
          <label className={styles.field}>
            <span>
              Quantity{source?.unitOfMeasure ? ` (${humanizeCode(source.unitOfMeasure).toLowerCase()})` : ""}
              {mode !== "receive" && source ? ` · max ${maxOut}` : ""}
            </span>
            <input type="number" min={0.01} step="any" inputMode="decimal" max={mode !== "receive" && source ? maxOut : undefined} value={quantity} aria-invalid={Boolean(errors.quantity)} aria-describedby="stock-qty-error" onChange={(e) => setQuantity(e.target.value)} />
            <FieldError id="stock-qty-error" message={errors.quantity} />
          </label>
          <label className={styles.field}>
            <span>Reference (optional, unique)</span>
            <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. PO-2026-118" />
          </label>
          <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
            <button type="submit" className={styles.buttonPrimary} disabled={ctx.busy}>
              {ctx.busy ? "Recording…" : mode === "receive" ? "Receive stock" : mode === "issue" ? "Issue stock" : "Transfer stock"}
            </button>
          </div>
        </form>
      </section>
      <aside className={styles.inspector} aria-label="Selected holding">
        {source ? (
          <section className={styles.card}>
            <div className={styles.cardHeader}><h2>{source.resourceName}</h2></div>
            <div style={{ display: "grid", gap: 12, padding: "4px 16px 16px" }}>
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--rc-text-muted)" }}>Holding #{source.inventoryId} at {source.holderName}</p>
              <QuantityFacts row={source} />
              {mode === "transfer" && destination ? (
                <p style={{ margin: 0, fontSize: 12.5 }}>Destination #{destination.inventoryId} at {destination.holderName} currently has {formatQuantity(destination.quantityOnHand, destination.unitOfMeasure)} on hand.</p>
              ) : null}
              <MovementHistory ctx={ctx} row={source} />
            </div>
          </section>
        ) : (
          <section className={styles.card}>
            <div className={styles.emptyState}><p>Choose a holding to see its quantities and history.</p></div>
          </section>
        )}
      </aside>
    </div>
  );
}
