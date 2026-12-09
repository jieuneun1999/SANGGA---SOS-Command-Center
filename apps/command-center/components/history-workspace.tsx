"use client";

import { ArrowCounterClockwise, CaretRight, ClockCounterClockwise, FileText, LockKey, MagnifyingGlass, ShieldCheck, Truck, WarningCircle } from "@phosphor-icons/react";
import { useEffect, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { OperationsClientError } from "../lib/operations-client";
import { compactReferences } from "../lib/display-format";
import { deriveHistoryWorkspaceModel, getHistoryTabForKey, HISTORY_TAB_LABELS, HISTORY_TABS, resolveHistoryDetailRequest, synchronizeHistoryAuditSource, type HistoryAuditSource, type HistoryDetailInput, type HistoryRecord, type HistoryTab } from "../lib/history-workspace-model";
import { useOperations } from "./operations-provider";
import { HistoryRecordInspector, HistoryCategoryMark, HistoryBadge, historyRecordTitle, historyRecordStatus, historyRecordType, HistoryTime, historyHumanize } from "./history-record-inspector";
import styles from "./history-workspace.module.css";

type DetailState = { key: string; detail: HistoryDetailInput | null; loading: boolean; error: string | null };
const EMPTY_EVENTS = [] as const;
const EMPTY_INCIDENTS = [] as const;
const EMPTY_DISPATCHES = [] as const;
const SCOPE_ICONS = { events: ClockCounterClockwise, incidents: FileText, dispatches: Truck, audit: ShieldCheck };
const SCOPE_CONTEXT: Record<HistoryTab, string> = {
  events: "Current public SOS snapshot. This is not a complete long-range event archive.",
  incidents: "Resolved and closed incidents returned by the operational snapshot.",
  dispatches: "Completed and cancelled dispatches returned by the operational snapshot.",
  audit: "Audit entries are limited to the selected record and its returned timeline.",
};
function getDetailError(error: unknown): string {
  return error instanceof OperationsClientError ? error.message : "The selected history record could not be loaded.";
}
function auditSourceForRecord(record: HistoryRecord | null): HistoryAuditSource | null {
  if (record?.kind === "incident") return { kind: "incident", id: record.incidentId };
  if (record?.kind === "dispatch") return { kind: "dispatch", id: record.dispatchId };
  return null;
}
function recordContext(record: HistoryRecord): string {
  if (record.kind === "incident") return historyHumanize(record.priorityCode);
  if (record.kind === "dispatch") return record.teamCode ?? "Unassigned";
  if (record.kind === "audit") return record.actorUsername?.trim() || "Actor not recorded";
  return [record.barangayDisplayName, record.districtNo === null ? null : `District ${record.districtNo}`].filter(Boolean).join(" · ") || (record.coordinates.latitude !== null && record.coordinates.longitude !== null ? `${record.coordinates.latitude.toFixed(5)}, ${record.coordinates.longitude.toFixed(5)}` : "Location unavailable");
}

export function HistoryWorkspace() {
  const {
    client,
    state,
    loading,
    error,
    retrySnapshot,
    operatorSession,
    operationalSnapshot,
    operationalLoading,
    openLogin,
    loadOperational,
  } = useOperations();
  const [activeTab, setActiveTab] = useState<HistoryTab>("events");
  const [search, setSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [auditSource, setAuditSource] = useState<HistoryAuditSource | null>(null);
  const [detailRevision, setDetailRevision] = useState(0);
  const [detailState, setDetailState] = useState<DetailState | null>(null);

  const events = state.alerts ?? EMPTY_EVENTS;
  const incidents = operationalSnapshot?.incidents ?? EMPTY_INCIDENTS;
  const dispatches = operationalSnapshot?.dispatches ?? EMPTY_DISPATCHES;
  const model = useMemo(
    () =>
      deriveHistoryWorkspaceModel({
        events,
        incidents,
        dispatches,
        activeTab,
        search,
        selectedKey,
        auditSource,
        auditDetail: detailState?.detail ?? null,
      }),
    [activeTab, auditSource, detailState?.detail, dispatches, events, incidents, search, selectedKey],
  );

  const detailRequest = resolveHistoryDetailRequest({
    activeTab,
    selectedRecord: model.selectedRecord,
    auditSource,
  });
  const detailRequestKey = detailRequest?.key ?? null;
  const detailRequestKind = detailRequest?.kind ?? null;
  const detailRequestId = detailRequest?.id ?? null;
  const matchingDetail = detailState?.key === detailRequestKey ? detailState : null;
  const detailLoading = Boolean(
    operatorSession &&
      detailRequestKey &&
      (!matchingDetail || matchingDetail.loading),
  );
  const publicUnavailable = !loading && Boolean(error) && events.length === 0;
  const protectedUnavailable =
    activeTab !== "events" && Boolean(operatorSession) && !operationalLoading && !operationalSnapshot;
  const scopeCount =
    activeTab === "events"
      ? model.counts.events
      : activeTab === "incidents"
        ? model.counts.incidents
        : activeTab === "dispatches"
          ? model.counts.dispatches
          : model.counts.audit;

  useEffect(() => {
    const synchronizedSource = synchronizeHistoryAuditSource(
      activeTab,
      auditSource,
      detailRequest,
    );
    if (
      !synchronizedSource ||
      (auditSource?.kind === synchronizedSource.kind &&
        auditSource.id === synchronizedSource.id)
    ) {
      return;
    }

    let current = true;
    queueMicrotask(() => {
      if (!current) return;
      setAuditSource((previous) =>
        previous?.kind === synchronizedSource.kind &&
        previous.id === synchronizedSource.id
          ? previous
          : synchronizedSource,
      );
    });

    return () => {
      current = false;
    };
  }, [activeTab, auditSource, detailRequest]);

  useEffect(() => {
    if (!operatorSession || !detailRequestKey || !detailRequestKind || detailRequestId === null) return;

    let current = true;
    const request =
      detailRequestKind === "incident"
        ? client.fetchIncidentDetail(detailRequestId).then((detail) => ({ kind: "incident" as const, detail }))
        : client.fetchDispatchDetail(detailRequestId).then((detail) => ({ kind: "dispatch" as const, detail }));

    void request
      .then((detail) => {
        if (!current) return;
        setDetailState({ key: detailRequestKey, detail, loading: false, error: null });
      })
      .catch((requestError: unknown) => {
        if (!current) return;
        setDetailState({ key: detailRequestKey, detail: null, loading: false, error: getDetailError(requestError) });
      });

    return () => {
      current = false;
    };
  }, [client, detailRequestId, detailRequestKey, detailRequestKind, operatorSession, detailRevision]);

  function updateAuditSource(nextSource: HistoryAuditSource | null): void {
    if (!nextSource) return;
    setAuditSource((previous) =>
      previous?.kind === nextSource.kind && previous.id === nextSource.id
        ? previous
        : nextSource,
    );
  }

  function selectTab(tab: HistoryTab): void {
    if (tab === "incidents" || tab === "dispatches") {
      const archiveModel = deriveHistoryWorkspaceModel({
        events,
        incidents,
        dispatches,
        activeTab: tab,
        search,
        selectedKey: null,
        auditSource,
        auditDetail: detailState?.detail ?? null,
      });
      const nextSource = auditSourceForRecord(archiveModel.selectedRecord);
      updateAuditSource(nextSource);
    } else if (tab === "audit" && (activeTab === "incidents" || activeTab === "dispatches")) {
      const archiveModel = deriveHistoryWorkspaceModel({
        events,
        incidents,
        dispatches,
        activeTab,
        search,
        selectedKey,
        auditSource,
        auditDetail: detailState?.detail ?? null,
      });
      const nextSource = auditSourceForRecord(archiveModel.selectedRecord);
      updateAuditSource(nextSource);
    }
    setActiveTab(tab);
    setSelectedKey(null);
  }

  function handleTabKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    tab: HistoryTab,
  ): void {
    const nextTab = getHistoryTabForKey(tab, event.key);
    if (!nextTab) return;
    event.preventDefault();
    selectTab(nextTab);
    document.getElementById(`history-tab-${nextTab}`)?.focus();
  }

  function selectRecord(record: HistoryRecord): void {
    if (record.key === model.selectedKey) return;
    setSelectedKey(record.key);
    const nextSource = auditSourceForRecord(record);
    if (nextSource) {
      updateAuditSource(nextSource);
      setDetailState({ key: record.key, detail: null, loading: true, error: null });
    }
  }

  function updateSearch(nextSearch: string): void {
    if (activeTab === "incidents" || activeTab === "dispatches") {
      const nextModel = deriveHistoryWorkspaceModel({
        events,
        incidents,
        dispatches,
        activeTab,
        search: nextSearch,
        selectedKey,
        auditSource,
        auditDetail: detailState?.detail ?? null,
      });
      const nextSource = auditSourceForRecord(nextModel.selectedRecord);
      updateAuditSource(nextSource);
    }
    setSearch(nextSearch);
  }

  const canRenderRecords = activeTab === "events" ? !loading && !publicUnavailable : Boolean(operatorSession && operationalSnapshot);
  const scopeLoading = activeTab === "events" ? loading : operationalLoading;
  const auditWaiting = activeTab === "audit" && detailLoading;
  const source = model.auditSourceRecord;
  const ScopeIcon = SCOPE_ICONS[activeTab];
  const emptyMessage = search.trim() ? "No records match the current search."
    : activeTab === "audit" ? source ? "No audit rows were returned for the selected record." : "Select a terminal incident or dispatch to inspect its recorded audit events."
      : activeTab === "incidents" ? "No resolved or closed incidents were returned."
        : activeTab === "dispatches" ? "No completed or cancelled dispatches were returned." : "No SOS events were returned in the current snapshot.";
  return <section className={styles.page} aria-labelledby="history-title" data-testid="history-workspace">
    <header className={styles.header}><h1 id="history-title">History</h1><p>Review recorded SOS events, terminal incidents, completed dispatches and available audit evidence.</p></header>
    <div className={styles.tabs} role="tablist" aria-label="History scope" aria-orientation="horizontal">
      {HISTORY_TABS.map(tab => {
        const Icon = SCOPE_ICONS[tab];
        return <button id={`history-tab-${tab}`} key={tab} type="button" role="tab" aria-selected={activeTab === tab}
          aria-controls={`history-tabpanel-${tab}`} tabIndex={activeTab === tab ? 0 : -1}
          onClick={() => selectTab(tab)} onKeyDown={event => handleTabKeyDown(event, tab)}><Icon size={21} aria-hidden="true" />{HISTORY_TAB_LABELS[tab]}</button>;
      })}
    </div>
    <div key={activeTab} className={`${styles.tabPanel} rc-view-enter`} id={`history-tabpanel-${activeTab}`} role="tabpanel" aria-labelledby={`history-tab-${activeTab}`} tabIndex={-1}>
      <form className={styles.toolbar} aria-label="Search history records" onSubmit={event => event.preventDefault()}>
        <label className={styles.search} htmlFor="history-search"><MagnifyingGlass size={19} aria-hidden="true" /><span className={styles.srOnly}>Search {HISTORY_TAB_LABELS[activeTab].toLowerCase()}</span>
          <input id="history-search" type="search" value={search} onChange={event => updateSearch(event.target.value)} placeholder="Search reference, type, status or keyword…" /></label>
        <button className={styles.button} type="button" disabled={!search} onClick={() => updateSearch("")}><ArrowCounterClockwise size={16} aria-hidden="true" />Reset</button>
      </form>
      <section className={styles.register} aria-label={`${HISTORY_TAB_LABELS[activeTab]} register`}>
        <div className={styles.scopeContext}><span><ScopeIcon size={14} aria-hidden="true" />{activeTab === "audit" && source ? `Audit source: ${source.reference}` : HISTORY_TAB_LABELS[activeTab]}</span><span>Operational records · Read only</span></div>
        {activeTab === "events" && error && events.length > 0 && <p className={styles.notice} role="status">Snapshot refresh failed; showing the last returned event records.</p>}
        {!canRenderRecords ? <div className={styles.state} role={scopeLoading ? "status" : undefined}>
          {scopeLoading ? <ScopeIcon size={30} aria-hidden="true" /> : <WarningCircle size={30} aria-hidden="true" />}<h2>{activeTab === "events" ? publicUnavailable ? "Event snapshot unavailable" : "Loading event snapshot" : !operatorSession ? "Operator access required" : protectedUnavailable ? "History data unavailable" : "Loading operational history"}</h2>
          <p>{activeTab === "events" ? "Event History uses the current public SOS snapshot." : "Incident, dispatch and selected-record audit history require the authenticated operational snapshot."}</p>
          {scopeLoading ? <div className={styles.skeleton} /> : <button className={styles.button} type="button" onClick={() => activeTab === "events" ? retrySnapshot() : !operatorSession ? openLogin() : void loadOperational()}>{!operatorSession && activeTab !== "events" ? "Sign in to view history" : "Try again"}</button>}
        </div> : <>
          <div className={styles.columnHead} aria-hidden="true"><span>Date & time</span><span>Reference</span><span>{activeTab === "audit" ? "Recorded action" : activeTab === "dispatches" ? "Linked incident" : "Type / description"}</span><span>Status</span><span>{activeTab === "incidents" ? "Priority" : activeTab === "dispatches" ? "Team" : activeTab === "audit" ? "Recorded actor" : "Location"}</span><span /></div>
          <div className={styles.recordsScroll}>
            {auditWaiting ? <p className={styles.state} role="status">Loading audit rows for the selected record…</p> : activeTab === "audit" && matchingDetail?.error ? <p className={styles.state} role="alert">Audit rows could not be loaded for the selected record.</p> : model.visibleRecords.length === 0 ? <div className={styles.state}><ScopeIcon size={28} aria-hidden="true" /><h2>{search ? "No matching records" : "No records to display"}</h2><p>{emptyMessage}</p></div> :
              <ul className={styles.records} aria-label="History records">{model.visibleRecords.map(record => <li key={record.key}>
                <button type="button" className={styles.row} aria-pressed={record.key === model.selectedKey} onClick={() => selectRecord(record)}>
                  <span className={styles.dateCell}><HistoryCategoryMark type={historyRecordType(record, operationalSnapshot)} audit={record.kind === "audit"} /><HistoryTime value={record.timestamp} /></span>
                  <span className={styles.reference} title={record.kind === "audit" ? record.recordReference : record.reference}>{record.kind === "audit" ? `Event #${record.eventId}` : compactReferences(record.reference)}</span>
                  <span className={styles.rowTitle} title={historyRecordTitle(record)}><strong>{historyRecordTitle(record)}</strong><small>{record.kind === "event" ? "SOS report" : record.kind === "incident" ? historyHumanize(record.incidentTypeCode) : record.kind === "audit" ? record.recordReference : "Dispatch record"}</small></span>
                  <HistoryBadge value={historyRecordStatus(record)} /><span className={styles.context} title={recordContext(record)}>{recordContext(record)}</span><CaretRight size={15} aria-hidden="true" />
                </button>
              </li>)}</ul>}
          </div>
          <footer className={styles.footer}><span>{scopeLoading || auditWaiting ? "Refreshing returned records…" : `${model.visibleRecords.length} shown · ${scopeCount} returned in scope`}</span><span>Times in PHT · Newest first</span></footer>
        </>}
        <p className={styles.sourceNote}>{SCOPE_CONTEXT[activeTab]}</p>
      </section>
      <aside className={styles.inspector} aria-labelledby="history-inspector-title" data-testid="history-inspector" tabIndex={0}>
        <header className={styles.inspectorHeader}><h2 id="history-inspector-title"><FileText size={17} aria-hidden="true" />Selected Record</h2><span><ScopeIcon size={13} aria-hidden="true" />{HISTORY_TAB_LABELS[activeTab]}</span></header>
        {canRenderRecords ? <>
          {detailLoading ? <p className={styles.detailStatus} role="status">Loading selected record detail…</p> : matchingDetail?.error ? <div className={styles.detailError} role="alert"><p>{matchingDetail.error}</p><button type="button" className={styles.button} onClick={() => { setDetailState(null); setDetailRevision(value => value + 1); }}>Retry detail</button></div> : null}
          <HistoryRecordInspector record={model.selectedRecord} detail={matchingDetail?.detail ?? null} source={source} snapshot={operationalSnapshot} />
        </> : <div className={styles.state}><LockKey size={28} aria-hidden="true" /><p>{scopeLoading ? "Record detail will appear when this scope is available." : "Choose an available record to inspect its returned facts."}</p></div>}
      </aside>
    </div>
  </section>;
}
