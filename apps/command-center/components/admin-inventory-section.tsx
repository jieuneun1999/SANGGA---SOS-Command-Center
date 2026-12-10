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
  const [form, setForm] = useState<{ resourceId: string; holderType: AdminHolderType; holderId: string; initial: string }>({ resourceId: "", holderType: "TEAM", holderId: "", initial: "" });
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
    const initial = form.initial.trim() ? Number(form.initial) : 0;
    if (!Number.isFinite(initial) || initial < 0) nextErrors.initial = "Enter zero or a positive quantity.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    await ctx.run(async () => {
      const created = await ctx.client.createAdminHolding({ resourceId: Number(form.resourceId), holderType: form.holderType, holderId: Number(form.holderId) });
      // Starting stock is still an audited Receive movement, just done in the same click.
      if (initial > 0) await ctx.client.receiveResourceStock({ inventoryId: created.inventoryId, quantity: initial, movementReference: autoReference("receive") });
      await ctx.reloadOperational();
      setCreating(false);
      setSelectedId(created.inventoryId);
      return initial > 0 ? `Created holding #${created.inventoryId} with ${initial} in stock.` : `Created empty holding #${created.inventoryId}. Use Restock to add stock.`;
    }, "The inventory holding could not be created.");
  }

  const lifecycle: LifecycleAction[] = [];
  if (selected && !creating) {
    const reserved = selected.quantityReserved > 0;
    lifecycle.push({
      key: "delete",
      label: "Delete holding",
      tone: "danger",
      blocked: reserved,
      description: reserved
        ? `${formatQuantity(selected.quantityReserved, selected.unitOfMeasure)} is reserved for an active dispatch. Release or issue it on the dispatch first.`
        : `Removes this holding${selected.quantityOnHand ? ` and its ${formatQuantity(selected.quantityOnHand, selected.unitOfMeasure)} on hand` : ""}. Holdings that supplied a dispatch are kept for the dispatch records.`,
      onRun: () => ctx.deleteRecord("holding", selected.inventoryId, `holding #${selected.inventoryId}`, `This permanently removes the ${selected.resourceName} holding at ${selected.holderName}${selected.quantityOnHand ? `, including ${formatQuantity(selected.quantityOnHand, selected.unitOfMeasure)} on hand and its stock history` : ""}.`),
    });
  }

  return (
    <div className={styles.split}>
      <section className={styles.register} aria-label="Inventory holdings register">
        <SectionHeading
          actions={
            <>
              <SearchBox value={query} onChange={setQuery} label="Search item or holder" />
              <button type="button" className={styles.buttonPrimary} onClick={() => { setCreating(true); setErrors({}); setForm({ resourceId: "", holderType: "TEAM", holderId: "", initial: "" }); }}>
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
              <label className={`${styles.field} ${styles.fullWidth}`}>
                <span>Starting stock (optional)</span>
                <input type="number" min={0} step="any" inputMode="decimal" value={form.initial} onChange={(e) => setForm({ ...form, initial: e.target.value })} placeholder="0" aria-describedby="hold-init-error" />
                <FieldError id="hold-init-error" message={errors.initial} />
              </label>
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
              <StockAdjuster key={selected.inventoryId} ctx={ctx} row={selected} inventory={inventory} />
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

export function autoReference(mode: StockMode, now = new Date()): string {
  const prefix = mode === "receive" ? "RCV" : mode === "issue" ? "ISS" : "TRF";
  const stamp = now.toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const suffix = (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(16).slice(2)).replace(/-/g, "").slice(0, 6).toUpperCase();
  return `${prefix}-${stamp}-${suffix}`;
}

const MODE_COPY: Record<StockMode, { label: string; verb: string; hint: string }> = {
  receive: { label: "Add stock", verb: "Add", hint: "Delivery or donation arrives at this holder." },
  issue: { label: "Remove stock", verb: "Remove", hint: "Used up, distributed or written off." },
  transfer: { label: "Move to…", verb: "Move", hint: "Send stock to another holder of the same item." },
};

function StockAdjuster({ ctx, row, inventory }: { ctx: AdminSectionContext; row: OperationalInventory; inventory: OperationalInventory[] }) {
  const [mode, setMode] = useState<StockMode>("receive");
  const [quantity, setQuantity] = useState("");
  const [destId, setDestId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const destinations = inventory.filter((r) => r.resourceCode === row.resourceCode && r.inventoryId !== row.inventoryId);
  const destination = destinations.find((d) => String(d.inventoryId) === destId) ?? null;
  const qty = Number(quantity);
  const unit = humanizeCode(row.unitOfMeasure, "unit").toLowerCase();
  const max = mode === "receive" ? null : row.availableQuantity;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quantity.trim() || !Number.isFinite(qty) || qty <= 0) return setError("Enter how many.");
    if (max !== null && qty > max) return setError(`Only ${max} ${unit} can be moved (reserved stock stays).`);
    if (mode === "transfer" && !destination) return setError("Choose where to move it.");
    setError(null);
    const ok = await ctx.run(async () => {
      const ref = autoReference(mode);
      if (mode === "receive") await ctx.client.receiveResourceStock({ inventoryId: row.inventoryId, quantity: qty, movementReference: ref });
      else if (mode === "issue") await ctx.client.issueResourceStock({ inventoryId: row.inventoryId, quantity: qty, movementReference: ref });
      else if (destination) await ctx.client.transferResourceStock({ sourceInventoryId: row.inventoryId, destinationInventoryId: destination.inventoryId, quantity: qty, transferReference: ref });
      await ctx.reloadOperational();
      if (mode === "receive") return `Added ${qty} ${unit}. On hand is now ${row.quantityOnHand + qty}.`;
      if (mode === "issue") return `Removed ${qty} ${unit}. On hand is now ${row.quantityOnHand - qty}.`;
      return `Moved ${qty} ${unit} to ${destination?.holderCode ?? destination?.holderName}.`;
    }, "The stock change was not saved.");
    if (ok) setQuantity("");
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate style={{ display: "grid", gap: 10, border: "1px solid var(--dashboard-border)", borderRadius: 6, padding: 12 }} aria-label="Change stock">
      <div className={styles.subTabs} role="group" aria-label="Stock change type" style={{ padding: 0 }}>
        {(Object.keys(MODE_COPY) as StockMode[]).map((key) => (
          <button key={key} type="button" className={styles.subTabButton} aria-pressed={mode === key} onClick={() => { setMode(key); setError(null); }}>
            {MODE_COPY[key].label}
          </button>
        ))}
      </div>
      <p style={{ margin: 0, fontSize: 12, color: "var(--rc-text-muted)" }}>{MODE_COPY[mode].hint}</p>
      {mode === "transfer" ? (
        destinations.length ? (
          <label className={styles.field}>
            <span>To</span>
            <select value={destId} onChange={(e) => setDestId(e.target.value)}>
              <option value="">Choose a holder…</option>
              {destinations.map((d) => (
                <option key={d.inventoryId} value={d.inventoryId}>{d.holderCode ?? d.holderName} · {d.quantityOnHand} on hand</option>
              ))}
            </select>
          </label>
        ) : (
          <p style={{ margin: 0, fontSize: 12.5 }}>No other holder has {row.resourceName}. Add a holding for it first.</p>
        )
      ) : null}
      <div style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
        <label className={styles.field} style={{ flex: "1 1 120px" }}>
          <span>Quantity ({unit}){max !== null ? ` · up to ${max}` : ""}</span>
          <input type="number" min={0.01} step="any" inputMode="decimal" value={quantity} onChange={(e) => { setQuantity(e.target.value); setError(null); }} placeholder="e.g. 10" aria-invalid={Boolean(error)} />
        </label>
        {[10, 50, 100].map((n) => (
          <button key={n} type="button" className={styles.buttonSecondary} onClick={() => { setQuantity(String(n)); setError(null); }} disabled={max !== null && n > max}>{n}</button>
        ))}
        <button type="submit" className={styles.buttonPrimary} disabled={ctx.busy}>
          {ctx.busy ? "Saving…" : `${MODE_COPY[mode].verb}${quantity && qty > 0 ? ` ${qty} ${unit}` : ""}`}
        </button>
      </div>
      {error ? <p role="alert" style={{ margin: 0, fontSize: 12, color: "var(--rc-danger-bright)" }}>{error}</p> : null}
    </form>
  );
}
