"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowsClockwise, CaretRight, CheckCircle, MagnifyingGlass, Truck, WarningCircle, XCircle } from "@phosphor-icons/react";
import type { OperationalDispatch, OperationalDispatchDetail, OperationalIncident } from "../lib/operational-types";
import { OperationsClientError } from "../lib/operations-client";
import { canCancelDispatch, DEFAULT_DISPATCH_FILTERS, deriveDispatchesWorkspaceModel, DISPATCH_STAGE_FILTERS, DISPATCH_STAGE_MEANING, dispatchStageIndex, humanizeDispatchCode, nextDispatchAction, type DispatchFilters, type DispatchStatusCode } from "../lib/dispatches-workspace-model";
import { useOperations } from "./operations-provider";
import { WorkspaceLink as Link } from "./workspace-motion";
import { AssignedResponse, DispatchAllocations, DispatchBadge, DispatchCategory, DispatchContext, DispatchLifecycle, DispatchTime, dispatchTypeLabel } from "./dispatch-detail-sections";
import styles from "./dispatches-workspace.module.css";
import { compactReferences } from "../lib/display-format";
import { StageConfirmDialog, type StageConfirmRequest } from "./stage-confirm-dialog";

const STEP_CONFIRM_COPY: Record<string, string> = {
  approve: "The recommended team is deployed and the incident moves to In progress.",
  "en-route": "Confirm the team has left for the scene.",
  arrived: "Confirm the team has reached the scene.",
  complete: "Confirm the response is finished. The team becomes available again.",
};

const EMPTY_DISPATCHES: readonly OperationalDispatch[] = [];
type ActionState = { kind: "idle" } | { kind: "pending" | "success" | "error"; dispatchId: number; message: string };

function errorMessage(error: unknown) {
  return error instanceof OperationsClientError ? error.message : "The dispatch action could not be completed. Try refreshing the record.";
}

function StageTrack({ code }: { code: string }) {
  const index = dispatchStageIndex(code);
  const cancelled = code === "CANCELLED";
  return <span className={styles.stageTrack} data-cancelled={cancelled || undefined} title={DISPATCH_STAGE_MEANING[code as DispatchStatusCode] ?? humanizeDispatchCode(code)} aria-label={`Stage: ${humanizeDispatchCode(code)}`}>
    {[0, 1, 2, 3, 4].map(step => <i key={step} data-on={!cancelled && step <= index ? "" : undefined} />)}
    <em>{cancelled ? "Cancelled" : humanizeDispatchCode(code)}</em>
  </span>;
}

function DispatchGroup({ title, description, records, incidents, selectedId, onSelect }: { title: string; description: string; records: readonly OperationalDispatch[]; incidents: readonly OperationalIncident[]; selectedId: number | null; onSelect: (id: number) => void }) {
  return <section className={styles.group} aria-label={title}><header><h2>{title} <span>{records.length}</span></h2><p>{description}</p></header>
    {records.length ? <ul className={styles.list} aria-label={title}>{records.map(record => {
      const incident = incidents.find(item => item.incidentId === record.incidentId);
      return <li key={record.dispatchId}><button type="button" className={styles.row} aria-pressed={record.dispatchId === selectedId} onClick={() => onSelect(record.dispatchId)}>
        <DispatchCategory type={incident?.incidentTypeCode || "OTHER"} />
        <span className={styles.rowCopy}><small title={record.dispatchReference}>{compactReferences(record.dispatchReference)}</small><strong title={incident?.title}>{compactReferences(incident?.title || record.incidentReference)}</strong><span>{record.teamCode || "Team unassigned"}{record.vehicleCode ? ` · ${record.vehicleCode}` : ""} · {compactReferences(record.incidentReference)}</span><StageTrack code={record.statusCode} /></span>
        <DispatchTime value={record.updatedAt || record.requestedAt} /><DispatchBadge code={record.statusCode} /><CaretRight size={15} aria-hidden="true" />
      </button></li>;
    })}</ul> : <p className={styles.empty}>No matching {title.toLowerCase()}.</p>}
  </section>;
}

export function DispatchesWorkspace() {
  const { client, operatorSession, operationalSnapshot, operationalLoading, openLogin, loadOperational } = useOperations();
  const [filters, setFilters] = useState<DispatchFilters>(DEFAULT_DISPATCH_FILTERS);
  const [selectedDispatchId, setSelectedDispatchId] = useState<number | null>(null);
  const [detail, setDetail] = useState<OperationalDispatchDetail | null>(null);
  const [detailFailure, setDetailFailure] = useState<{ dispatchId: number; message: string } | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [action, setAction] = useState<ActionState>({ kind: "idle" });
  const [confirmRequest, setConfirmRequest] = useState<StageConfirmRequest | null>(null);
  const busyRef = useRef(false);
  const selectedRef = useRef<number | null>(null);
  const detailScrollRef = useRef<HTMLDivElement>(null);
  const dispatches = operationalSnapshot?.dispatches ?? EMPTY_DISPATCHES;
  const model = useMemo(() => deriveDispatchesWorkspaceModel({ dispatches, filters, selectedDispatchId }), [dispatches, filters, selectedDispatchId]);
  const selected = model.selectedDispatch;
  const selectedDetail = detail?.dispatchId === model.selectedDispatchId ? detail : null;
  const record = selectedDetail ?? selected;
  const incident = operationalSnapshot?.incidents.find(item => item.incidentId === record?.incidentId);
  const nextAction = record ? nextDispatchAction(record.statusCode) : null;
  const detailError = detailFailure?.dispatchId === model.selectedDispatchId ? detailFailure.message : null;
  const actionForSelection = action.kind !== "idle" && action.dispatchId === model.selectedDispatchId ? action : null;
  const actionBusy = action.kind === "pending";

  useEffect(() => {
    selectedRef.current = model.selectedDispatchId;
    if (detailScrollRef.current) detailScrollRef.current.scrollTop = 0;
  }, [model.selectedDispatchId]);

  useEffect(() => {
    const id = model.selectedDispatchId;
    if (!operatorSession || id === null) return;
    let current = true;
    void client.fetchDispatchDetail(id).then(result => {
      if (!current) return;
      setDetail(result); setDetailFailure(null);
    }).catch((error: unknown) => {
      if (current) setDetailFailure({ dispatchId: id, message: errorMessage(error) });
    });
    return () => { current = false; };
  }, [client, model.selectedDispatchId, selected?.statusCode, selected?.updatedAt, operatorSession, refreshVersion]);

  async function runCommand(pendingMessage: string, successMessage: string, command: (dispatchId: number) => Promise<unknown>) {
    const id = model.selectedDispatchId;
    if (!operatorSession || id === null || !selectedDetail || busyRef.current) return;
    busyRef.current = true;
    setAction({ kind: "pending", dispatchId: id, message: pendingMessage });
    try {
      await command(id);
      const refreshed = await client.fetchDispatchDetail(id);
      if (selectedRef.current === id) setDetail(refreshed);
      await loadOperational();
      setAction({ kind: "success", dispatchId: id, message: successMessage });
    } catch (error: unknown) {
      const conflict = error instanceof OperationsClientError && (error.status === 409 || error.status === 423);
      setAction({ kind: "error", dispatchId: id, message: conflict ? "The dispatch changed before this action completed. Refreshing authoritative state; review it before trying again." : errorMessage(error) });
      try {
        const refreshed = await client.fetchDispatchDetail(id);
        if (selectedRef.current === id) setDetail(refreshed);
        await loadOperational();
      } catch {
        if (selectedRef.current === id) setDetailFailure({ dispatchId: id, message: "The latest dispatch state could not be refreshed. Refresh the record before another action." });
      }
    } finally { busyRef.current = false; setConfirmRequest(null); }
  }

  function handleAdvance() {
    if (!nextAction || !selectedDetail) return;
    const action = nextAction;
    // Completing a dispatch means the supplies were used: deduct what is still reserved before Oracle closes it.
    const toIssue = action.action === "complete" ? selectedDetail.resourceAllocations.filter(a => a.statusCode === "RESERVED" && a.quantityReserved > a.quantityIssued) : [];
    setConfirmRequest({
      title: `${action.label}?`,
      body: <p>{compactReferences(selectedDetail.dispatchReference)} · {selectedDetail.teamCode || "Assigned team"}. {STEP_CONFIRM_COPY[action.action]}{toIssue.length ? ` ${toIssue.length} reserved suppl${toIssue.length === 1 ? "y is" : "ies are"} issued and deducted from stock.` : ""}</p>,
      confirmLabel: action.label,
      run: () => runCommand("Updating dispatch…", `${action.label} completed.${toIssue.length ? " Reserved supplies were deducted from stock." : ""} The dispatch record has been refreshed.`, async id => {
        if (action.action === "approve") return client.approveDispatch(id, []);
        for (const allocation of toIssue) await client.issueReserved(id, allocation.allocationId, allocation.quantityReserved - allocation.quantityIssued);
        return client.progressDispatch(id, action.action);
      }),
    });
  }

  function handleCancel() {
    if (!selectedDetail) return;
    const reserved = selectedDetail.resourceAllocations.filter(allocation => allocation.statusCode === "RESERVED");
    setConfirmRequest({
      title: "Cancel this dispatch?",
      body: <p>{compactReferences(selectedDetail.dispatchReference)} · {selectedDetail.teamCode || "Assigned team"}. The team is freed{reserved.length ? " and reserved supplies return to stock" : ""}. This cannot be undone.</p>,
      confirmLabel: "Cancel dispatch",
      tone: "danger",
      run: () => runCommand("Cancelling dispatch…", reserved.length ? "Dispatch cancelled. Reserved supplies were returned to stock and the team is available again." : "Dispatch cancelled. The team is available again.", async id => {
        for (const allocation of reserved) await client.releaseReserved(id, allocation.allocationId);
        await client.progressDispatch(id, "cancel");
      }),
    });
  }

  function handleReserve(resourceCode: string, quantity: number) {
    const item = operationalSnapshot?.inventory.find(row => row.resourceCode === resourceCode);
    void runCommand("Loading supplies…", `Loaded ${quantity} ${item?.resourceName ?? "item(s)"} onto ${selectedDetail?.teamCode ?? "the team"} and reserved for this dispatch.`, id => client.loadDispatchSupply(id, resourceCode, quantity));
  }

  function handleIssue(allocationId: number, quantity: number) {
    setConfirmRequest({
      title: "Issue reserved supplies?",
      body: <p>{quantity} unit(s) are handed to the team and deducted from stock.</p>,
      confirmLabel: "Issue supplies",
      run: () => runCommand("Issuing supplies…", "Supplies issued and deducted from stock.", id => client.issueReserved(id, allocationId, quantity)),
    });
  }

  function handleRelease(allocationId: number) {
    setConfirmRequest({
      title: "Release reserved supplies?",
      body: <p>The reserved quantity goes back to available stock and is no longer held for this dispatch.</p>,
      confirmLabel: "Release to stock",
      run: () => runCommand("Releasing supplies…", "Reserved supplies were returned to stock.", id => client.releaseReserved(id, allocationId)),
    });
  }

  const registerHeader = <><header className={styles.registerHeader}><span className={styles.registerIcon} aria-hidden="true"><Truck size={29} weight="duotone" /></span><div><h1 id="dispatches-title">Dispatches</h1><p>Monitor and manage response assignments.</p></div><div className={styles.count}><strong>{operationalSnapshot ? dispatches.length : "—"}</strong><small>Total dispatches</small></div></header>
    <form className={styles.filters} aria-label="Filter dispatches" onSubmit={event => event.preventDefault()}><label className={styles.search}><MagnifyingGlass size={17} aria-hidden="true" /><input type="search" aria-label="Search dispatches" placeholder="Search dispatch reference, incident, team, or unit…" value={filters.search} onChange={event => setFilters(previous => ({ ...previous, search: event.target.value }))} /></label><div className={styles.stageChips} role="group" aria-label="Filter by stage">{DISPATCH_STAGE_FILTERS.map(stage => { const count = stage.code === "ALL" ? dispatches.length : dispatches.filter(item => item.statusCode === stage.code).length; return <button key={stage.code} type="button" aria-pressed={filters.status === stage.code} onClick={() => setFilters(previous => ({ ...previous, status: stage.code }))}>{stage.label}<span>{count}</span></button>; })}</div><div className={styles.filterRow}><button className={styles.refresh} type="button" onClick={() => { setRefreshVersion(v => v + 1); void loadOperational(); }} disabled={operationalLoading}><ArrowsClockwise size={17} aria-hidden="true" />{operationalLoading ? "Refreshing…" : "Refresh"}</button>{(filters.search || filters.status !== "ALL") && <button className={styles.textButton} type="button" onClick={() => setFilters(DEFAULT_DISPATCH_FILTERS)}>Clear filters</button>}</div></form></>;

  if (!operatorSession || !operationalSnapshot) return <section className={styles.page} aria-labelledby="dispatches-title"><div className={styles.register}>{registerHeader}</div><div className={styles.unavailable} role="status"><WarningCircle size={28} aria-hidden="true" /><h2>{!operatorSession ? "Operator access required" : operationalLoading ? "Loading dispatches" : "Dispatch data unavailable"}</h2><p>{!operatorSession ? "Sign in to inspect dispatch assignments and authorized actions." : "The authenticated operational snapshot is required."}</p><button className={styles.secondaryButton} type="button" onClick={() => !operatorSession ? openLogin() : void loadOperational()}>{!operatorSession ? "Sign in" : "Try again"}</button></div></section>;

  return <section className={styles.page} aria-labelledby="dispatches-title">
    <StageConfirmDialog request={confirmRequest} busy={actionBusy} onClose={() => setConfirmRequest(null)} />
    <div className={styles.register}>{registerHeader}<div className={styles.registerScroll}>
      <DispatchGroup title="Pending / Recommended" description="Recommendations awaiting operator review." records={model.pending} incidents={operationalSnapshot.incidents} selectedId={model.selectedDispatchId} onSelect={setSelectedDispatchId} />
      <DispatchGroup title="Active Assignments" description="Approved and in-progress dispatches." records={model.active} incidents={operationalSnapshot.incidents} selectedId={model.selectedDispatchId} onSelect={setSelectedDispatchId} />
      {model.terminal.length > 0 && <details className={styles.terminal} open={filters.status === "COMPLETED" || filters.status === "CANCELLED" || model.terminal.some(item => item.dispatchId === model.selectedDispatchId)}><summary>Completed / Cancelled ({model.terminal.length})</summary><DispatchGroup title="Terminal dispatches" description="Completed and cancelled assignment records." records={model.terminal} incidents={operationalSnapshot.incidents} selectedId={model.selectedDispatchId} onSelect={setSelectedDispatchId} /></details>}
      {model.unknown.length > 0 && <DispatchGroup title="Other statuses" description="Records with an unrecognized status." records={model.unknown} incidents={operationalSnapshot.incidents} selectedId={model.selectedDispatchId} onSelect={setSelectedDispatchId} />}
    </div></div>
    <div className={styles.detail} aria-label="Selected dispatch">
      {record ? <><header className={styles.detailHeader}><DispatchCategory type={incident?.incidentTypeCode || "OTHER"} large /><div className={styles.identity}><div><h2 title={record.dispatchReference}>{compactReferences(record.dispatchReference)}</h2><DispatchBadge code={record.statusCode} /></div><strong>{compactReferences(incident?.title || record.incidentReference)}</strong><p>{compactReferences(record.incidentReference)}{incident ? ` · ${dispatchTypeLabel(incident.incidentTypeCode)}` : ""}</p></div><div className={styles.headerMeta}><div><span>Requested</span><DispatchTime value={record.requestedAt} /></div><div><span>Last updated</span><DispatchTime value={record.updatedAt} /></div><div><span>Linked incident</span><Link className={styles.textLink} href="/incidents">{compactReferences(record.incidentReference)}<ArrowRight size={14} aria-hidden="true" /></Link></div></div></header>
        <div className={styles.detailScroll} ref={detailScrollRef}>
          {detailError && <div className={styles.error} role="alert">{detailError}<button type="button" className={styles.textButton} onClick={() => { setDetailFailure(null); setRefreshVersion(v => v + 1); }}>Retry detail</button></div>}
          {selectedDetail ? <div className={styles.detailGrid}>
            <AssignedResponse detail={selectedDetail} snapshot={operationalSnapshot} incident={incident} />
            <DispatchContext detail={selectedDetail} incident={incident} />
            <DispatchLifecycle detail={selectedDetail} nextAction={nextAction} busy={actionBusy || Boolean(detailError)} onAdvance={handleAdvance}>
              <div className={styles.nowActions}>
                {nextAction ? <button type="button" className={styles.primaryButton} disabled={actionBusy || Boolean(detailError)} onClick={handleAdvance}>{nextAction.action === "approve" ? <CheckCircle size={19} aria-hidden="true" /> : <Truck size={19} aria-hidden="true" />}{actionForSelection?.kind === "pending" ? "Updating dispatch…" : nextAction.label}</button> : null}
                {canCancelDispatch(record.statusCode) && <button type="button" className={styles.cancelLink} disabled={actionBusy || Boolean(detailError)} onClick={handleCancel}><XCircle size={15} aria-hidden="true" />Cancel dispatch</button>}
              </div>
              {actionForSelection && <p className={`${styles.trackerFeedback} ${actionForSelection.kind === "error" ? styles.error : styles.feedback}`} role={actionForSelection.kind === "error" ? "alert" : "status"}>{actionForSelection.message}</p>}
            </DispatchLifecycle>
            <DispatchAllocations detail={selectedDetail} snapshot={operationalSnapshot} busy={actionBusy} onRelease={canCancelDispatch(selectedDetail.statusCode) ? handleRelease : undefined} onIssue={canCancelDispatch(selectedDetail.statusCode) ? handleIssue : undefined} onReserve={canCancelDispatch(selectedDetail.statusCode) ? handleReserve : undefined} />
          </div> : !detailError && <div className={styles.loading} role="status" aria-label="Loading dispatch detail"><span /><span /><span /><p>Loading assignment and allocation records…</p></div>}
        </div>
      </> : <div className={styles.unavailable}><Truck size={30} aria-hidden="true" /><h2>No dispatch selected</h2><p>Select a dispatch from the register, or clear the current filters.</p></div>}
    </div>
  </section>;
}
