"use client";

import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { formatManilaDateTime, humanizeCode } from "../lib/display-format";
import type { AdminResponderRecord, AdminResponderStatusCode, UpdateAdminResponderInput } from "../lib/operational-types";

import {
  FieldError,
  LifecycleCard,
  ReadOnlyField,
  SearchBox,
  SectionHeading,
  errorMessage,
  matches,
  type FieldErrors,
  type LifecycleAction,
} from "./admin-master-shared";
import { StatusBadge, type AdminSectionContext } from "./admin-resources-panel";
import styles from "./admin-workspace.module.css";

const DISPATCH_DRIVEN = new Set(["ASSIGNED", "EN_ROUTE", "ON_SCENE"]);

export function AdminRespondersSection({ ctx }: { ctx: AdminSectionContext }) {
  const [responders, setResponders] = useState<AdminResponderRecord[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [teamFilter, setTeamFilter] = useState("");
  const [mode, setMode] = useState<"edit" | "create">("edit");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const empty = { code: "", name: "", teamId: "", status: "AVAILABLE", contact: "" };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [capForm, setCapForm] = useState({ code: "", level: "", certified: "", expires: "" });
  const [capErrors, setCapErrors] = useState<FieldErrors>({});
  const teams = ctx.snapshot?.teams ?? [];
  const capabilityTypes = ctx.reference?.capabilityTypes ?? [];

  const load = useCallback(async () => {
    try {
      setResponders(await ctx.client.fetchAdminResponders());
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, "Responders could not be loaded."));
    }
  }, [ctx.client]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void load();
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const list = useMemo(() => responders ?? [], [responders]);
  const selected = list.find((r) => r.responderId === selectedId) ?? list[0] ?? null;
  const original = useMemo(
    () =>
      selected
        ? { code: selected.responderCode, name: selected.displayName, teamId: selected.teamId === null ? "" : String(selected.teamId), status: selected.statusCode, contact: selected.contactNumber ?? "" }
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
      setCapForm({ code: "", level: "", certified: "", expires: "" });
      setCapErrors({});
    });
    return () => {
      cancelled = true;
    };
  }, [mode, original]);

  const dirty = mode === "create" ? Boolean(form.code || form.name) : original !== null && JSON.stringify(form) !== JSON.stringify(original);
  const choose = (id: number) => {
    if (!dirty || window.confirm("Discard unsaved changes to this responder?")) {
      setMode("edit");
      setSelectedId(id);
    }
  };
  const visible = list.filter(
    (r) => (!teamFilter || String(r.teamId ?? "none") === teamFilter) && matches(query, r.responderCode, r.displayName, r.teamCode, ...r.capabilities.map((c) => c.capabilityLabel)),
  );
  const locked = mode === "edit" && selected !== null && (DISPATCH_DRIVEN.has(selected.statusCode) || selected.activeDispatchCount > 0);
  const assignable = capabilityTypes.filter((t) => !selected?.capabilities.some((c) => c.capabilityCode === t.code));

  async function refreshAll(responderId?: number) {
    await Promise.all([load(), ctx.reloadOperational()]);
    if (responderId) setSelectedId(responderId);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FieldErrors = {};
    if (mode === "create" && !/^[A-Za-z0-9][A-Za-z0-9._-]{1,127}$/.test(form.code.trim())) nextErrors.code = "Use 2-128 letters, digits, dot, dash or underscore.";
    if (!form.name.trim()) nextErrors.name = "Display name is required.";
    if (form.contact.trim().length > 64) nextErrors.contact = "Contact number must be at most 64 characters.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await ctx.run(async () => {
      if (mode === "create") {
        const created = await ctx.client.createAdminResponder({
          responderCode: form.code.trim(),
          displayName: form.name.trim(),
          teamId: form.teamId ? Number(form.teamId) : null,
          statusCode: form.status as AdminResponderStatusCode,
          contactNumber: form.contact.trim() || null,
        });
        setMode("edit");
        await refreshAll(created.responderId);
        return `Created responder ${created.responderCode}. Assign capabilities below so Spatial matching can use them.`;
      }
      if (!selected || !original) return;
      const patch: UpdateAdminResponderInput = {};
      if (form.name.trim() !== original.name) patch.displayName = form.name.trim();
      if (form.teamId !== original.teamId) patch.teamId = form.teamId ? Number(form.teamId) : null;
      if (form.status !== original.status) patch.statusCode = form.status as AdminResponderStatusCode;
      if (form.contact.trim() !== original.contact) patch.contactNumber = form.contact.trim() || null;
      if (Object.keys(patch).length === 0) return "No changes to save.";
      const updated = await ctx.client.updateAdminResponder(selected.responderId, patch);
      await refreshAll(updated.responderId);
      return `Saved responder ${updated.responderCode}.`;
    }, "The responder could not be saved.");
  }

  async function addCapability(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const nextErrors: FieldErrors = {};
    if (!capForm.code) nextErrors.code = "Choose a capability.";
    if (capForm.certified && capForm.expires && capForm.expires < capForm.certified) nextErrors.expires = "Expiry must be on or after certification.";
    if (capForm.expires && Date.parse(`${capForm.expires}T23:59:59+08:00`) <= Date.now()) nextErrors.expires = "Expiry is in the past; the capability would not count for dispatch.";
    setCapErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const label = capabilityTypes.find((t) => t.code === capForm.code)?.label ?? capForm.code;
    await ctx.run(async () => {
      await ctx.client.assignAdminCapability(selected.responderId, capForm.code, {
        proficiencyLevel: capForm.level ? Number(capForm.level) : null,
        certifiedAt: capForm.certified ? `${capForm.certified}T00:00:00+08:00` : null,
        expiresAt: capForm.expires ? `${capForm.expires}T23:59:59+08:00` : null,
      });
      setCapForm({ code: "", level: "", certified: "", expires: "" });
      await refreshAll(selected.responderId);
      return `Assigned ${label} to ${selected.responderCode}.`;
    }, "The capability could not be assigned.");
  }

  function removeCapability(code: string, label: string) {
    if (!selected) return;
    ctx.confirm({
      title: `Remove ${label} from ${selected.responderCode}?`,
      body: `${selected.displayName} will no longer count as ${label.toLowerCase()}-qualified in Oracle Spatial team matching. The removal is audited.`,
      confirmLabel: "Remove capability",
      tone: "danger",
      run: async () => {
        await ctx.client.removeAdminCapability(selected.responderId, code);
        await refreshAll(selected.responderId);
      },
    });
  }

  const lifecycle: LifecycleAction[] = [];
  if (mode === "edit" && selected && !locked) {
    const update = (patch: UpdateAdminResponderInput, done: string) => async () => {
      await ctx.client.updateAdminResponder(selected.responderId, patch);
      await refreshAll(selected.responderId);
      return done;
    };
    lifecycle.push(
      selected.statusCode === "OFF_DUTY"
        ? { key: "restore", label: "Reactivate", tone: "secondary", description: "Mark the responder Available so the team counts them again.", onRun: () => void ctx.run(update({ statusCode: "AVAILABLE" }, `${selected.responderCode} is available again.`), "The responder could not be reactivated.") }
        : { key: "archive", label: "Retire (off duty)", tone: "secondary", description: "Keeps history and capabilities, but excludes the responder from eligibility.", onRun: () => void ctx.run(update({ statusCode: "OFF_DUTY" }, `${selected.responderCode} set off duty.`), "The responder could not be retired.") },
    );
    if (selected.teamId !== null) {
      lifecycle.push({ key: "unassign", label: "Unassign from team", tone: "secondary", description: `Removes the link to ${selected.teamCode}; the responder record stays.`, onRun: () => void ctx.run(update({ teamId: null }, `${selected.responderCode} unassigned from ${selected.teamCode}.`), "The responder could not be unassigned.") });
    }
    lifecycle.push({
      key: "delete",
      label: "Delete unused responder",
      tone: "danger",
      description: "Only responders without dispatch history or capability assignments can be deleted.",
      onRun: () =>
        ctx.deleteRecord("responder", selected.responderId, `responder ${selected.responderCode}`, `This permanently removes ${selected.displayName}.`,
          {
            archive: selected.statusCode !== "OFF_DUTY" ? { label: "Retire instead", run: async () => { await ctx.client.updateAdminResponder(selected.responderId, { statusCode: "OFF_DUTY" }); await refreshAll(selected.responderId); } } : undefined,
            afterDelete: load,
          }),
    });
  }

  return (
    <div className={styles.split}>
      <section className={styles.register} aria-label="Responders register">
        <SectionHeading
          actions={
            <>
              <SearchBox value={query} onChange={setQuery} label="Search name, code or capability" />
              <label className={styles.field} style={{ flex: "0 1 200px" }}>
                <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Filter by team</span>
                <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
                  <option value="">All teams</option>
                  <option value="none">No team</option>
                  {teams.map((t) => (
                    <option key={t.teamId} value={t.teamId}>{t.teamCode}</option>
                  ))}
                </select>
              </label>
              <button type="button" className={styles.buttonPrimary} onClick={() => { if (!dirty || window.confirm("Discard unsaved changes?")) { setMode("create"); setForm({ ...empty, teamId: teamFilter && teamFilter !== "none" ? teamFilter : "" }); setErrors({}); } }}>
                <Plus size={15} aria-hidden="true" />
                Add responder
              </button>
            </>
          }
        >
          Responders
        </SectionHeading>
        {loadError ? <div className={styles.bannerError} role="alert">{loadError}</div> : null}
        <div className={styles.tableScroll} tabIndex={0}>
          {responders === null ? (
            <div className={styles.emptyState}><p>Loading responders…</p></div>
          ) : visible.length === 0 ? (
            <div className={styles.emptyState}><p>{list.length === 0 ? "No responders recorded." : "No responder matches the filters."}</p></div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Responder</th>
                  <th scope="col">Team</th>
                  <th scope="col">Status</th>
                  <th scope="col">Capabilities</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const isSelected = mode === "edit" && selected?.responderId === r.responderId;
                  return (
                    <tr key={r.responderId} data-selected={isSelected} onClick={() => choose(r.responderId)}>
                      <th scope="row">
                        <button type="button" className={styles.rowButton} aria-pressed={isSelected} onClick={(e) => { e.stopPropagation(); choose(r.responderId); }}>
                          <span className={styles.rowPrimary}>{r.displayName}</span>
                          <span className={styles.rowSecondary}>{r.responderCode}</span>
                        </button>
                      </th>
                      <td>{r.teamCode ?? "No team"}</td>
                      <td><StatusBadge code={r.statusCode} positive="AVAILABLE" muted="OFF_DUTY" /></td>
                      <td style={{ fontSize: 12 }}>{r.capabilities.length === 0 ? "None" : r.capabilities.map((c) => c.capabilityLabel + (c.expired ? " (expired)" : "")).join(", ")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <aside className={styles.inspector} aria-label="Responder editor">
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2>{mode === "create" ? "Add responder" : selected ? `Edit responder ${selected.responderCode}` : "Select a responder"}</h2>
          </div>
          {mode === "create" || selected ? (
            <form className={styles.formGrid} onSubmit={(event) => void submit(event)} noValidate>
              {mode === "create" ? (
                <label className={styles.field}>
                  <span>Responder code (required, unique)</span>
                  <input value={form.code} aria-invalid={Boolean(errors.code)} aria-describedby="rsp-code-error" onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="QC-RSP-101" />
                  <FieldError id="rsp-code-error" message={errors.code} />
                </label>
              ) : (
                <ReadOnlyField label="Responder code" value={form.code} hint="Codes are fixed after creation." />
              )}
              <label className={styles.field}>
                <span>Display name (required)</span>
                <input value={form.name} aria-invalid={Boolean(errors.name)} aria-describedby="rsp-name-error" onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <FieldError id="rsp-name-error" message={errors.name} />
              </label>
              {locked ? (
                <>
                  <ReadOnlyField label="Team" value={selected?.teamCode ?? "No team"} hint="Locked while on an active dispatch." />
                  <ReadOnlyField label="Status" value={humanizeCode(form.status)} hint="Set by the active dispatch." />
                </>
              ) : (
                <>
                  <label className={styles.field}>
                    <span>Team</span>
                    <select value={form.teamId} onChange={(e) => setForm({ ...form, teamId: e.target.value })}>
                      <option value="">No team</option>
                      {teams.map((t) => (
                        <option key={t.teamId} value={t.teamId}>{t.teamCode} · {t.teamName}</option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span>Status</span>
                    <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                      <option value="AVAILABLE">Available</option>
                      <option value="OFF_DUTY">Off duty (retired)</option>
                    </select>
                  </label>
                </>
              )}
              <label className={styles.field}>
                <span>Contact number (optional)</span>
                <input value={form.contact} inputMode="tel" aria-invalid={Boolean(errors.contact)} aria-describedby="rsp-contact-error" onChange={(e) => setForm({ ...form, contact: e.target.value })} />
                <FieldError id="rsp-contact-error" message={errors.contact} />
              </label>
              {mode === "edit" && selected ? (
                <p style={{ margin: 0, alignSelf: "end", fontSize: 12, color: "var(--rc-text-muted)" }}>
                  {selected.dispatchHistoryCount} dispatch record{selected.dispatchHistoryCount === 1 ? "" : "s"} · {selected.activeDispatchCount} active
                </p>
              ) : <span />}
              <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                <button type="submit" className={styles.buttonPrimary} disabled={ctx.busy || (mode === "edit" && !dirty)}>
                  {ctx.busy ? "Saving…" : mode === "create" ? "Create responder" : "Save changes"}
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

        {mode === "edit" && selected ? (
          <section className={styles.card} aria-label="Capability assignments">
            <div className={styles.cardHeader}>
              <h2>Capabilities</h2>
            </div>
            <div style={{ padding: "4px 16px 14px", display: "grid", gap: 8 }}>
              {selected.capabilities.length === 0 ? (
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--rc-text-muted)" }}>No capabilities assigned. This responder does not qualify the team for any specialist dispatch.</p>
              ) : (
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
                  {selected.capabilities.map((cap) => (
                    <li key={cap.capabilityCode} style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between", padding: "8px 10px", border: "1px solid var(--dashboard-border)", borderRadius: 6 }}>
                      <span style={{ display: "grid", gap: 2 }}>
                        <strong style={{ fontSize: 13, fontWeight: 500 }}>
                          {cap.capabilityLabel}
                          {cap.expired ? <span className={`${styles.badge} ${styles.badgeDisabled}`} style={{ marginLeft: 8 }}>Expired</span> : null}
                        </strong>
                        <span style={{ fontSize: 11.5, color: "var(--rc-text-muted)" }}>
                          {cap.proficiencyLevel ? `Level ${cap.proficiencyLevel}` : "Level not set"} · {cap.expiresAt ? `expires ${formatManilaDateTime(cap.expiresAt)}` : "no expiry"}
                        </span>
                      </span>
                      <button type="button" className={styles.buttonSecondary} disabled={ctx.busy || locked} onClick={() => removeCapability(cap.capabilityCode, cap.capabilityLabel)} aria-label={`Remove ${cap.capabilityLabel}`}>
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {assignable.length > 0 ? (
                <form className={styles.formGrid} onSubmit={(event) => void addCapability(event)} noValidate style={{ padding: 0 }}>
                  <label className={styles.field}>
                    <span>Add capability</span>
                    <select value={capForm.code} onChange={(e) => setCapForm({ ...capForm, code: e.target.value })} aria-describedby="cap-code-error">
                      <option value="">Choose…</option>
                      {assignable.map((t) => (
                        <option key={t.code} value={t.code}>{t.label}</option>
                      ))}
                    </select>
                    <FieldError id="cap-code-error" message={capErrors.code} />
                  </label>
                  <label className={styles.field}>
                    <span>Proficiency (optional)</span>
                    <select value={capForm.level} onChange={(e) => setCapForm({ ...capForm, level: e.target.value })}>
                      <option value="">Not set</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>Level {n}</option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.field}>
                    <span>Certified on (optional)</span>
                    <input type="date" value={capForm.certified} onChange={(e) => setCapForm({ ...capForm, certified: e.target.value })} />
                  </label>
                  <label className={styles.field}>
                    <span>Expires on (optional)</span>
                    <input type="date" value={capForm.expires} aria-describedby="cap-exp-error" onChange={(e) => setCapForm({ ...capForm, expires: e.target.value })} />
                    <FieldError id="cap-exp-error" message={capErrors.expires} />
                  </label>
                  <div className={`${styles.actionsRow} ${styles.fullWidth}`}>
                    <button type="submit" className={styles.buttonPrimary} disabled={ctx.busy}>
                      Assign capability
                    </button>
                  </div>
                </form>
              ) : (
                <p style={{ margin: 0, fontSize: 12, color: "var(--rc-text-muted)" }}>All capability types are assigned.</p>
              )}
            </div>
          </section>
        ) : null}
        <LifecycleCard title="Archive, unassign and delete" actions={lifecycle} busy={ctx.busy} />
      </aside>
    </div>
  );
}
