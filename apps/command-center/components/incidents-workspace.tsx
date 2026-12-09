"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowCounterClockwise, ArrowRight, CaretRight, CheckCircle, MagnifyingGlass, WarningCircle } from "@phosphor-icons/react";

import { OperationsClientError } from "../lib/operations-client";
import type {
  OperationalIncident,
  OperationalIncidentDetail,
} from "../lib/operational-types";
import {
  DEFAULT_INCIDENT_FILTERS,
  INCIDENT_PRIORITY_CODES,
  buildIncidentFilterOptions,
  deriveIncidentsWorkspaceModel,
  humanizeIncidentCode,
  formatIncidentTimestamp,
  nextIncidentStatus,
  previousIncidentStatus,
  hasActiveDispatch,
  type IncidentFilters,
  type IncidentLifecycleCode,
} from "../lib/incidents-workspace-model";

import { useOperations } from "./operations-provider";
import { IncidentBadge, IncidentCategoryMark, IncidentControlsHeading, IncidentNotice, IncidentOverview, IncidentRecordTime, IncidentReports, IncidentTimeline, IncidentUnits, incidentTypeLabel } from "./incident-detail-sections";
import styles from "./incidents-workspace.module.css";
import { compactReferences } from "../lib/display-format";
import { StageConfirmDialog, type StageConfirmRequest } from "./stage-confirm-dialog";

const ADVANCE_COPY: Record<string, string> = {
  ACKNOWLEDGED: "Confirms an operator has reviewed the incident.",
  IN_PROGRESS: "Marks the response as under way.",
  RESOLVED: "Marks the emergency as handled. Priority is locked after this.",
  CLOSED: "Closes the record. It stays available in History.",
};

type IncidentTab = "overview" | "timeline" | "units" | "reports";
type ActionKind = "status" | "priority" | null;

const INCIDENT_TABS: readonly { key: IncidentTab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "timeline", label: "Timeline" },
  { key: "units", label: "Units" },
  { key: "reports", label: "Reports" },
];

const EMPTY_INCIDENTS: readonly OperationalIncident[] = [];
const EMPTY_DISPATCHES = [] as const;

function actionErrorMessage(error: unknown): string {
  if (error instanceof OperationsClientError) return error.message;
  return "The incident action could not be completed.";
}

export function IncidentsWorkspace() {
  const {
    client,
    operatorSession,
    operationalSnapshot,
    operationalLoading,
    openLogin,
    loadOperational,
  } = useOperations();
  const [filters, setFilters] = useState<IncidentFilters>(DEFAULT_INCIDENT_FILTERS);
  const [selectedIncidentId, setSelectedIncidentId] = useState<number | null>(null);
  const selectedIdRef = useRef<number | null>(null);
  const detailScrollRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<IncidentTab>("overview");
  const [detail, setDetail] = useState<OperationalIncidentDetail | null>(null);
  const [detailFailure, setDetailFailure] = useState<{
    incidentId: number;
    message: string;
  } | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<StageConfirmRequest | null>(null);
  const [priorityTarget, setPriorityTarget] = useState("");
  const [priorityTargetIncidentId, setPriorityTargetIncidentId] = useState<number | null>(null);
  const [actionKind, setActionKind] = useState<ActionKind>(null);
  const [actionIncidentId, setActionIncidentId] = useState<number | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const incidents = operationalSnapshot?.incidents ?? EMPTY_INCIDENTS;
  const dispatches = operationalSnapshot?.dispatches ?? EMPTY_DISPATCHES;
  const filterOptions = useMemo(
    () => buildIncidentFilterOptions(incidents),
    [incidents],
  );
  const model = useMemo(
    () =>
      deriveIncidentsWorkspaceModel({
        incidents,
        dispatches,
        filters,
        selectedIncidentId,
      }),
    [dispatches, filters, incidents, selectedIncidentId],
  );

  useEffect(() => {
    if (detailScrollRef.current) detailScrollRef.current.scrollTop = 0;
  }, [model.selectedIncidentId, activeTab]);

  useEffect(() => {
    const incidentId = model.selectedIncidentId;
    selectedIdRef.current = incidentId;
    if (!operatorSession || incidentId === null) {
      return;
    }

    let current = true;
    void client
      .fetchIncidentDetail(incidentId)
      .then((nextDetail) => {
        if (!current) return;
        setDetail(nextDetail);
        setDetailFailure((previous) =>
          previous?.incidentId === incidentId ? null : previous,
        );
      })
      .catch((error: unknown) => {
        if (!current) return;
        setDetailFailure({ incidentId, message: actionErrorMessage(error) });
      });

    return () => {
      current = false;
    };
  }, [client, model.selectedIncidentId, operatorSession]);

  const selectedIncident = model.selectedIncident;
  const selectedDetail =
    detail?.incidentId === model.selectedIncidentId ? detail : null;
  const detailError =
    detailFailure?.incidentId === model.selectedIncidentId
      ? detailFailure.message
      : null;
  const detailLoading =
    operatorSession !== null &&
    model.selectedIncidentId !== null &&
    selectedDetail === null &&
    detailError === null;
  const selectedStatus = selectedDetail?.statusCode ?? selectedIncident?.statusCode ?? null;
  const selectedPriority = selectedDetail?.priorityCode ?? selectedIncident?.priorityCode ?? null;
  const selectedLifecycle = selectedDetail
    ? deriveIncidentsWorkspaceModel({
        incidents: [selectedDetail],
        dispatches,
        filters: DEFAULT_INCIDENT_FILTERS,
        selectedIncidentId: selectedDetail.incidentId,
      }).lifecycle
    : model.lifecycle;
  const nextStatusCode = nextIncidentStatus(selectedStatus);
  const priorityLocked = selectedStatus === "RESOLVED" || selectedStatus === "CLOSED";
  const canRevert = operatorSession?.user.role === "ADMIN";
  const previousStatusCode = canRevert ? previousIncidentStatus(selectedStatus) : null;
  const revertBlocked = Boolean(selectedDetail && selectedStatus === "IN_PROGRESS" && hasActiveDispatch(selectedDetail.incidentId, dispatches));
  const effectivePriorityTarget =
    priorityTargetIncidentId === model.selectedIncidentId
      ? priorityTarget
      : selectedDetail?.priorityCode ?? "";
  const protectedState = !operatorSession
    ? "requires-auth"
    : operationalLoading && !operationalSnapshot
      ? "loading"
      : !operationalSnapshot
        ? "unavailable"
        : "ready";

  async function refreshIncident(id: number): Promise<void> {
    const refreshed = await client.fetchIncidentDetail(id);
    if (selectedIdRef.current === id) setDetail(refreshed);
    await loadOperational();
  }

  async function changeStatus(target: IncidentLifecycleCode, changeReason: string, revert: boolean): Promise<void> {
    if (!selectedDetail || !operatorSession || actionKind !== null) {
      if (!operatorSession) openLogin();
      return;
    }
    const incidentId = selectedDetail.incidentId;
    setActionKind("status");
    setActionIncidentId(incidentId);
    setActionMessage(null);
    setActionError(null);
    try {
      await client.transitionStatus(incidentId, { statusCode: target, changeReason });
      await refreshIncident(incidentId);
      setActionMessage(`Incident ${revert ? "reverted" : "moved"} to ${humanizeIncidentCode(target)}. Recorded in the timeline and history.`);
    } catch (error: unknown) {
      setActionError(actionErrorMessage(error));
    } finally {
      setActionKind(null);
      setConfirmRequest(null);
    }
  }

  function confirmAdvance(): void {
    if (!selectedDetail || !nextStatusCode) return;
    const target = nextStatusCode;
    setConfirmRequest({
      title: `Move incident to ${humanizeIncidentCode(target)}?`,
      body: <p>{compactReferences(selectedDetail.incidentReference)}: {humanizeIncidentCode(selectedDetail.statusCode)} → {humanizeIncidentCode(target)}. {ADVANCE_COPY[target]}</p>,
      confirmLabel: `Move to ${humanizeIncidentCode(target)}`,
      reason: { label: "Note for the timeline", required: false, placeholder: "What changed?" },
      run: reason => changeStatus(target, reason || `Operator moved incident to ${humanizeIncidentCode(target)}.`, false),
    });
  }

  function confirmRevert(): void {
    if (!selectedDetail || !previousStatusCode) return;
    const target = previousStatusCode;
    setConfirmRequest({
      title: `Revert incident to ${humanizeIncidentCode(target)}?`,
      body: <p>{compactReferences(selectedDetail.incidentReference)}: {humanizeIncidentCode(selectedDetail.statusCode)} → {humanizeIncidentCode(target)}. Use this to correct a status set by mistake. The revert and its reason are kept in the timeline and history.</p>,
      confirmLabel: `Revert to ${humanizeIncidentCode(target)}`,
      tone: "danger",
      reason: { label: "Reason for reverting", required: true, placeholder: "e.g. Marked resolved by mistake" },
      run: reason => changeStatus(target, `Reverted: ${reason}`.slice(0, 1000), true),
    });
  }

  function confirmPriority(): void {
    if (!selectedDetail || !effectivePriorityTarget || effectivePriorityTarget === selectedDetail.priorityCode) return;
    setConfirmRequest({
      title: `Set priority to ${humanizeIncidentCode(effectivePriorityTarget)}?`,
      body: <p>{compactReferences(selectedDetail.incidentReference)}: {humanizeIncidentCode(selectedDetail.priorityCode)} → {humanizeIncidentCode(effectivePriorityTarget)}.</p>,
      confirmLabel: "Set priority",
      run: () => updatePriority(),
    });
  }

  async function updatePriority(): Promise<void> {
    if (
      !selectedDetail ||
      !operatorSession ||
      actionKind !== null ||
      !effectivePriorityTarget ||
      effectivePriorityTarget === selectedDetail.priorityCode
    ) {
      if (!operatorSession) openLogin();
      return;
    }
    setActionKind("priority");
    setActionIncidentId(selectedDetail.incidentId);
    setActionMessage(null);
    setActionError(null);
    try {
      await client.setPriority(selectedDetail.incidentId, effectivePriorityTarget);
      await refreshIncident(selectedDetail.incidentId);
      setPriorityTarget("");
      setPriorityTargetIncidentId(selectedDetail.incidentId);
      setActionMessage("Incident priority updated.");
    } catch (error: unknown) {
      setActionError(actionErrorMessage(error));
    } finally {
      setActionKind(null);
      setConfirmRequest(null);
    }
  }

  function selectIncident(incidentId: number): void {
    setSelectedIncidentId(incidentId);
    setActiveTab("overview");
    if (actionKind === null) setActionIncidentId(null);
    setActionMessage(null);
    setActionError(null);
  }

  const notice =
    protectedState === "requires-auth"
      ? "Sign in to inspect protected incident records and actions."
      : protectedState === "loading"
        ? "Loading protected incident records."
        : protectedState === "unavailable"
          ? "Operational incident records are unavailable."
          : null;

  return (
    <section className={`${styles.page} ${protectedState !== "ready" ? styles.pageUnavailable : ""}`} aria-labelledby="incidents-title">
      {protectedState !== "ready" ? <div className={styles.protectedState}>
        <WarningCircle size={28} aria-hidden="true" /><h1 id="incidents-title">Incidents</h1>
        <IncidentNotice>{notice}</IncidentNotice>
        {protectedState === "requires-auth" ? <button className={styles.primaryButton} type="button" onClick={openLogin}>Sign in to view</button>
          : protectedState === "unavailable" ? <button className={styles.secondaryButton} type="button" onClick={() => void loadOperational()}>Retry loading incidents</button> : null}
      </div> : <>
        <aside className={styles.register} aria-label="Incident register">
          <header className={styles.registerHeader}>
            <span className={styles.registerIcon} aria-hidden="true"><WarningCircle size={26} /></span>
            <div><h1 id="incidents-title">Incidents</h1><p>Review and manage incident records across Quezon City.</p></div>
            <div className={styles.count}><strong>{filters.search || filters.type !== "ALL" || filters.priority !== "ALL" || filters.status !== "ALL" ? `${model.filteredIncidents.length} / ${incidents.length}` : incidents.length}</strong><small>Total incidents</small></div>
          </header>
          <form className={styles.filters} onSubmit={event => event.preventDefault()}>
            <label className={styles.search}><span className={styles.srOnly}>Search incidents</span><MagnifyingGlass size={18} aria-hidden="true" />
              <input type="search" value={filters.search} onChange={event => setFilters(current => ({ ...current, search: event.target.value }))} placeholder="Search incident reference or title…" />
            </label>
            <div className={styles.filterGrid}>
              <label>Type<select value={filters.type} onChange={event => setFilters(current => ({ ...current, type: event.target.value }))}><option value="ALL">All types</option>{filterOptions.types.map(value => <option key={value} value={value}>{incidentTypeLabel(value)}</option>)}</select></label>
              <label>Priority<select value={filters.priority} onChange={event => setFilters(current => ({ ...current, priority: event.target.value }))}><option value="ALL">All priorities</option>{filterOptions.priorities.map(value => <option key={value} value={value}>{humanizeIncidentCode(value)}</option>)}</select></label>
              <label>Status<select value={filters.status} onChange={event => setFilters(current => ({ ...current, status: event.target.value }))}><option value="ALL">All statuses</option>{filterOptions.statuses.map(value => <option key={value} value={value}>{humanizeIncidentCode(value)}</option>)}</select></label>
            </div>
          </form>
          <ul className={styles.registerList} aria-label="Incidents matching filters">
            {model.filteredIncidents.map(incident => <li key={incident.incidentId}>
              <button className={styles.registerRow} type="button" aria-current={incident.incidentId === model.selectedIncidentId ? "true" : undefined} onClick={() => selectIncident(incident.incidentId)}>
                <IncidentCategoryMark type={incident.incidentTypeCode} />
                <span className={styles.rowIdentity}><span title={incident.incidentReference}>{compactReferences(incident.incidentReference)}</span><strong title={incident.title}>{compactReferences(incident.title) || "Incident details unavailable"}</strong><small>{incidentTypeLabel(incident.incidentTypeCode)}</small></span>
                <span className={styles.rowBadges}><IncidentBadge value={incident.priorityCode} priority /><IncidentBadge value={incident.statusCode} /></span>
                <IncidentRecordTime value={incident.latestStatusChangeAt} /><CaretRight size={14} aria-hidden="true" />
              </button>
            </li>)}
            {!model.filteredIncidents.length && <li className={styles.empty}>No incidents match the current filters.</li>}
          </ul>
        </aside>
        <section className={styles.detail} aria-labelledby="incident-detail-title">
          {!selectedIncident ? <div className={styles.emptyWorkspace}><WarningCircle size={30} aria-hidden="true" /><h2 id="incident-detail-title">No incident selected</h2><p>Choose an incident or adjust the filters to inspect a record.</p></div> : <>
            <header className={styles.detailHeader}>
              <IncidentCategoryMark type={selectedIncident.incidentTypeCode} large />
              <div className={styles.detailIdentity}><p>{selectedDetail?.incidentReference ?? selectedIncident.incidentReference}</p><h2 id="incident-detail-title">{compactReferences(selectedDetail?.title ?? selectedIncident.title)}</h2><span>{incidentTypeLabel(selectedIncident.incidentTypeCode)}</span></div>
              <div className={styles.detailBadges}><IncidentBadge value={selectedPriority} priority /><IncidentBadge value={selectedStatus} /></div>
              <div className={styles.updated}><small>Status changed</small><time dateTime={(selectedDetail?.latestStatusChangeAt ?? selectedIncident.latestStatusChangeAt) || undefined}>{formatIncidentTimestamp(selectedDetail?.latestStatusChangeAt ?? selectedIncident.latestStatusChangeAt)}</time></div>
            </header>
            <div className={styles.tabs} role="tablist" aria-label="Incident detail sections">
              {INCIDENT_TABS.map((tab, index) => <button className={styles.tab} key={tab.key} type="button" role="tab"
                id={`incident-tab-${tab.key}`} aria-controls={`incident-tabpanel-${tab.key}`} aria-selected={activeTab === tab.key} tabIndex={activeTab === tab.key ? 0 : -1}
                onClick={() => setActiveTab(tab.key)} onKeyDown={event => {
                  const target = event.key === "ArrowRight" ? (index + 1) % INCIDENT_TABS.length : event.key === "ArrowLeft" ? (index + INCIDENT_TABS.length - 1) % INCIDENT_TABS.length : event.key === "Home" ? 0 : event.key === "End" ? INCIDENT_TABS.length - 1 : null;
                  if (target === null) return;
                  event.preventDefault(); setActiveTab(INCIDENT_TABS[target].key);
                  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[target]?.focus();
                }}>{tab.label}</button>)}
            </div>
            <div className={styles.detailScroll} ref={detailScrollRef}>
              {detailLoading && <div className={styles.detailLoading} role="status" aria-label="Loading incident detail"><span /><span /><span /></div>}
              {detailError && <div className={styles.detailError}><IncidentNotice error>{detailError}</IncidentNotice><button className={styles.secondaryButton} type="button" onClick={() => {
                setDetailFailure(null); setDetail(null); void refreshIncident(selectedIncident.incidentId).catch(error => setDetailFailure({ incidentId: selectedIncident.incidentId, message: actionErrorMessage(error) }));
              }}>Retry incident detail</button></div>}
              {INCIDENT_TABS.map(tab => <div className={styles.tabPanel} key={tab.key} id={`incident-tabpanel-${tab.key}`} role="tabpanel" aria-labelledby={`incident-tab-${tab.key}`} hidden={activeTab !== tab.key}>
                {selectedDetail && !detailError ? tab.key === "overview" ? <IncidentOverview detail={selectedDetail} lifecycle={selectedLifecycle} onShowReports={() => { setActiveTab("reports"); document.getElementById("incident-tab-reports")?.focus(); }} />
                  : tab.key === "timeline" ? <IncidentTimeline detail={selectedDetail} /> : tab.key === "units" ? <IncidentUnits units={model.units} /> : <IncidentReports detail={selectedDetail} /> : null}
              </div>)}
            </div>
              <StageConfirmDialog request={confirmRequest} busy={actionKind !== null} onClose={() => setConfirmRequest(null)} />
              <section className={styles.controls} aria-labelledby="incident-actions-title">
                <IncidentControlsHeading />
                <div className={styles.controlsGrid}>
                  <div className={styles.actionGroup}><span className={styles.groupLabel}>Change status</span><div>
                    <button className={styles.primaryButton} type="button" disabled={!selectedDetail || Boolean(detailError) || actionKind !== null || !nextStatusCode} onClick={confirmAdvance}>{actionKind === "status" && actionIncidentId === model.selectedIncidentId ? "Updating…" : nextStatusCode ? <>Move to {humanizeIncidentCode(nextStatusCode)}<ArrowRight size={15} aria-hidden="true" /></> : "No further stage"}</button>
                    {previousStatusCode && <button className={styles.secondaryButton} type="button" disabled={!selectedDetail || Boolean(detailError) || actionKind !== null || revertBlocked} onClick={confirmRevert} title={revertBlocked ? "A team is still deployed. Complete or cancel its dispatch first." : undefined}><ArrowCounterClockwise size={15} aria-hidden="true" />Revert to {humanizeIncidentCode(previousStatusCode)}</button>}
                  </div>{revertBlocked && <small className={styles.controlHint}>Revert is unavailable while a team is deployed. Complete or cancel its dispatch first.</small>}</div>
                  <div className={styles.actionGroup}><label htmlFor="incident-priority-target">Set priority to</label><div><select id="incident-priority-target" value={priorityLocked ? "" : effectivePriorityTarget} disabled={!selectedDetail || Boolean(detailError) || priorityLocked || actionKind !== null} onChange={event => { setPriorityTargetIncidentId(model.selectedIncidentId); setPriorityTarget(event.target.value); }}>
                    <option value="">{priorityLocked ? "Locked after resolution" : "Select priority"}</option>{INCIDENT_PRIORITY_CODES.map(priority => <option key={priority} value={priority}>{humanizeIncidentCode(priority)}</option>)}
                  </select><button className={styles.secondaryButton} type="button" disabled={!selectedDetail || Boolean(detailError) || priorityLocked || !effectivePriorityTarget || effectivePriorityTarget === selectedDetail.priorityCode || actionKind !== null} onClick={confirmPriority}>{actionKind === "priority" && actionIncidentId === model.selectedIncidentId ? "Updating…" : "Set Priority"}</button></div></div>
                </div>
                {actionIncidentId === model.selectedIncidentId && actionMessage && <p className={styles.success} role="status"><CheckCircle size={17} aria-hidden="true" />{actionMessage}</p>}
                {actionIncidentId === model.selectedIncidentId && actionError && <IncidentNotice error>{actionError}</IncidentNotice>}
              </section>
          </>}
        </section>
      </>}
    </section>
  );
}
