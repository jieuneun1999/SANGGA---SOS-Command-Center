"use client";

import {
  Clock,
  FileText,
  MagnifyingGlass,
  SpinnerGap,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";

import { OperationsClientError } from "../lib/operations-client";
import type {
  OperationalDispatchDetail,
  OperationalIncidentDetail,
} from "../lib/operational-types";
import {
  deriveHistoryWorkspaceModel,
  getAuditTimelineEntries,
  getHistoryTabForKey,
  HISTORY_TAB_LABELS,
  HISTORY_TABS,
  resolveHistoryDetailRequest,
  synchronizeHistoryAuditSource,
  type HistoryAuditRecord,
  type HistoryDetailInput,
  type HistoryDispatchRecord,
  type HistoryEventRecord,
  type HistoryIncidentRecord,
  type HistoryRecord,
  type HistoryTab,
  type HistoryAuditSource,
} from "../lib/history-workspace-model";

import { useOperations } from "./operations-provider";
import styles from "../app/page.module.css";

type DetailState = {
  key: string;
  detail: HistoryDetailInput | null;
  loading: boolean;
  error: string | null;
};

const EMPTY_EVENTS = [] as const;
const EMPTY_INCIDENTS = [] as const;
const EMPTY_DISPATCHES = [] as const;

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

function humanize(value: string | null | undefined): string {
  const normalized = value?.trim();
  if (!normalized) return "Unavailable";
  return normalized
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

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

function eventLocation(record: HistoryEventRecord): string {
  const district = record.districtNo === null ? null : `District ${record.districtNo}`;
  return [district, record.barangayDisplayName]
    .filter(Boolean)
    .join(" · ") || "Location unavailable";
}

function getDetailError(error: unknown): string {
  if (error instanceof OperationsClientError) return error.message;
  return "The selected history record could not be loaded.";
}

function auditSourceForRecord(record: HistoryRecord | null): HistoryAuditSource | null {
  if (record?.kind === "incident") {
    return { kind: "incident", id: record.incidentId };
  }
  if (record?.kind === "dispatch") {
    return { kind: "dispatch", id: record.dispatchId };
  }
  return null;
}

function recordTitle(record: HistoryRecord): string {
  if (record.kind === "event") return record.emergencyType;
  if (record.kind === "incident") return record.title;
  if (record.kind === "dispatch") return record.incidentReference;
  return record.actionType;
}

function recordMeta(record: HistoryRecord): string {
  if (record.kind === "event") {
    return `${eventLocation(record)} · ${formatTimestamp(record.timestamp)}`;
  }
  if (record.kind === "incident") {
    return `${humanize(record.priorityCode)} priority · ${formatTimestamp(record.timestamp)}`;
  }
  if (record.kind === "dispatch") {
    return `${record.teamCode ?? "Team unavailable"} · ${formatTimestamp(record.timestamp)}`;
  }
  return `${record.recordReference} · ${formatTimestamp(record.timestamp)}`;
}

function recordStatus(record: HistoryRecord): string {
  if (record.kind === "event") return humanize(record.status);
  if (record.kind === "incident") return humanize(record.statusCode);
  if (record.kind === "dispatch") return humanize(record.statusCode);
  return humanize(record.statusCode);
}

function TimelineRows({
  entries,
}: {
  entries: ReadonlyArray<{
    eventId: number;
    eventType: "STATUS" | "AUDIT" | "HISTORY";
    actionType: string;
    statusCode: string | null;
    priorStatusCode: string | null;
    occurredAt: string | null;
    actorUsername: string | null;
    reason: string | null;
    correlationId: string | null;
  }>;
}) {
  if (entries.length === 0) {
    return <p className={styles.historyEmptyState}>No timeline entries were returned for this record.</p>;
  }

  return (
    <ol className={styles.historyTimeline} aria-label="Returned record timeline">
      {entries.map((entry) => (
        <li className={styles.historyTimelineItem} key={entry.eventId}>
          <div className={styles.historyTimelineTopline}>
            <strong>{humanize(entry.actionType)}</strong>
            <span>{formatTimestamp(entry.occurredAt)}</span>
          </div>
          <span className={styles.historyTimelineMeta}>
            {humanize(entry.eventType)} · {entry.actorUsername?.trim() || "System / unavailable"}
          </span>
          {entry.statusCode || entry.priorStatusCode ? (
            <span className={styles.historyTimelineMeta}>
              {entry.priorStatusCode ? `${humanize(entry.priorStatusCode)} → ` : ""}
              {humanize(entry.statusCode)}
            </span>
          ) : null}
          {entry.reason ? <p>{entry.reason}</p> : null}
          {entry.correlationId ? <small>Correlation {entry.correlationId}</small> : null}
        </li>
      ))}
    </ol>
  );
}

function RecordList({
  records,
  selectedKey,
  onSelect,
  search,
  emptyMessage,
}: {
  records: readonly HistoryRecord[];
  selectedKey: string | null;
  onSelect: (record: HistoryRecord) => void;
  search: string;
  emptyMessage?: string;
}) {
  if (records.length === 0) {
    return (
      <p className={styles.historyEmptyState}>
        {search.trim()
          ? emptyMessage ?? "No records match the current search."
          : emptyMessage ?? "No records are available in this history scope."}
      </p>
    );
  }

  return (
    <ul className={styles.historyList} aria-label="History records">
      {records.map((record) => {
        const selected = record.key === selectedKey;
        return (
          <li key={record.key}>
            <button
              className={styles.historyListItem}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(record)}
            >
              <span className={styles.historyListTopline}>
                <strong>{record.kind === "audit" ? record.recordReference : record.reference}</strong>
                <span className={styles.historyStatus}>{recordStatus(record)}</span>
              </span>
              <span className={styles.historyListTitle}>{recordTitle(record)}</span>
              <span className={styles.historyListMeta}>{recordMeta(record)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className={styles.historyFact}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function EventInspector({ record }: { record: HistoryEventRecord }) {
  return (
    <div className={styles.historyDetailContent}>
      <div className={styles.historyDetailIdentity}>
        <span>Public event snapshot</span>
        <strong>{record.reference}</strong>
        <p>{record.emergencyType}</p>
      </div>
      <dl className={styles.historyDetailFacts}>
        <Fact label="Status" value={humanize(record.status)} />
        <Fact label="People reported" value={record.peopleCount ?? "Not recorded"} />
        <Fact label="Reported" value={formatTimestamp(record.reportedAt)} />
        <Fact label="Received" value={formatTimestamp(record.receivedAt)} />
        <Fact label="Location" value={eventLocation(record)} />
        <Fact label="Coordinates" value={formatCoordinates(record.coordinates)} />
      </dl>
      <section className={styles.historyDetailSection} aria-labelledby="history-event-description">
        <h3 id="history-event-description">Description</h3>
        <p>{record.description ?? "Description unavailable."}</p>
      </section>
      <p className={styles.historyDetailNote}>
        Event History reflects the current public SOS snapshot; it is not a complete long-range log.
      </p>
    </div>
  );
}

function IncidentInspector({
  record,
  detail,
}: {
  record: HistoryIncidentRecord;
  detail: OperationalIncidentDetail | null;
}) {
  const linkedReports = detail?.linkedReports.length ?? record.linkedReportCount;
  return (
    <div className={styles.historyDetailContent}>
      <div className={styles.historyDetailIdentity}>
        <span>Terminal incident</span>
        <strong>{record.reference}</strong>
        <p>{detail?.title ?? record.title}</p>
      </div>
      <dl className={styles.historyDetailFacts}>
        <Fact label="Status" value={humanize(detail?.statusCode ?? record.statusCode)} />
        <Fact label="Priority" value={humanize(detail?.priorityCode ?? record.priorityCode)} />
        <Fact label="Incident type" value={humanize(detail?.incidentTypeCode ?? record.incidentTypeCode)} />
        <Fact label="Linked reports" value={linkedReports} />
        <Fact label="Last status change" value={formatTimestamp(detail?.latestStatusChangeAt ?? record.timestamp)} />
      </dl>
      <section className={styles.historyDetailSection} aria-labelledby="history-incident-summary">
        <h3 id="history-incident-summary">Summary</h3>
        <p>{detail?.summary ?? record.summary ?? "Summary unavailable."}</p>
      </section>
      {detail ? (
        <section className={styles.historyDetailSection} aria-labelledby="history-incident-timeline">
          <h3 id="history-incident-timeline">Returned detail timeline</h3>
          <TimelineRows entries={detail.timeline} />
        </section>
      ) : null}
    </div>
  );
}

function DispatchInspector({
  record,
  detail,
}: {
  record: HistoryDispatchRecord;
  detail: OperationalDispatchDetail | null;
}) {
  return (
    <div className={styles.historyDetailContent}>
      <div className={styles.historyDetailIdentity}>
        <span>Terminal dispatch</span>
        <strong>{record.reference}</strong>
        <p>{record.incidentReference}</p>
      </div>
      <dl className={styles.historyDetailFacts}>
        <Fact label="Status" value={humanize(detail?.statusCode ?? record.statusCode)} />
        <Fact label="Team" value={detail?.teamCode ?? record.teamCode ?? "Unassigned"} />
        <Fact label="Responder / unit" value={detail?.responderCode ?? record.responderCode ?? "Unassigned"} />
        <Fact label="Vehicle" value={detail?.vehicleCode ?? record.vehicleCode ?? "Unassigned"} />
        <Fact label="Requested" value={formatTimestamp(detail?.requestedAt ?? record.requestedAt)} />
        <Fact label="Updated" value={formatTimestamp(detail?.updatedAt ?? record.updatedAt)} />
        {detail ? <Fact label="Returned allocations" value={detail.resourceAllocations.length} /> : null}
      </dl>
      {detail ? (
        <section className={styles.historyDetailSection} aria-labelledby="history-dispatch-timeline">
          <h3 id="history-dispatch-timeline">Returned detail timeline</h3>
          <TimelineRows entries={detail.timeline} />
        </section>
      ) : null}
    </div>
  );
}

function AuditInspector({
  record,
  sourceRecord,
  detail,
}: {
  record: HistoryAuditRecord | null;
  sourceRecord: HistoryIncidentRecord | HistoryDispatchRecord | null;
  detail: HistoryDetailInput | null;
}) {
  if (!record) {
    const noAuditRowsReturned =
      sourceRecord !== null &&
      detail !== null &&
      getAuditTimelineEntries(detail).length === 0;
    return (
      <div className={styles.historyInspectorEmpty}>
        <FileText size={28} weight="duotone" aria-hidden="true" />
        <p>
          {noAuditRowsReturned
            ? "No audit rows were returned for the selected record."
            : "Select a terminal incident or dispatch first to inspect its returned audit rows."}
        </p>
      </div>
    );
  }

  const auditEntries = detail ? getAuditTimelineEntries(detail) : [];

  return (
    <div className={styles.historyDetailContent}>
      <div className={styles.historyDetailIdentity}>
        <span>Selected-record audit</span>
        <strong>{record.recordReference}</strong>
        <p>{humanize(record.actionType)}</p>
      </div>
      <dl className={styles.historyDetailFacts}>
        <Fact label="Actor" value={record.actorLabel} />
        <Fact label="Status" value={record.statusCode ? humanize(record.statusCode) : "Status unavailable"} />
        <Fact
          label="Prior status"
          value={record.priorStatusCode ? humanize(record.priorStatusCode) : "Prior status unavailable"}
        />
        <Fact label="Occurred" value={formatTimestamp(record.occurredAt)} />
        <Fact label="Correlation" value={record.correlationId ?? "Correlation unavailable"} />
      </dl>
      <section className={styles.historyDetailSection} aria-labelledby="history-audit-reason">
        <h3 id="history-audit-reason">Reason</h3>
        <p>{record.reason ?? "Reason unavailable."}</p>
      </section>
      {sourceRecord ? (
        <p className={styles.historyDetailNote}>
          Audit rows are limited to the currently or most recently selected {sourceRecord.kind} record. They are not a global operator audit ledger.
        </p>
      ) : null}
      {detail ? (
        <section className={styles.historyDetailSection} aria-labelledby="history-audit-timeline">
          <h3 id="history-audit-timeline">Returned audit timeline</h3>
          <TimelineRows entries={auditEntries} />
        </section>
      ) : null}
    </div>
  );
}

function HistoryInspector({
  activeTab,
  selectedRecord,
  auditSourceRecord,
  detail,
}: {
  activeTab: HistoryTab;
  selectedRecord: HistoryRecord | null;
  auditSourceRecord: HistoryIncidentRecord | HistoryDispatchRecord | null;
  detail: HistoryDetailInput | null;
}) {
  if (!selectedRecord) {
    return (
      <div className={styles.historyInspectorEmpty}>
        <FileText size={28} weight="duotone" aria-hidden="true" />
        <p>Select a record to inspect the facts returned by the operations service.</p>
      </div>
    );
  }

  if (activeTab === "audit") {
    return (
      <AuditInspector
        record={selectedRecord.kind === "audit" ? selectedRecord : null}
        sourceRecord={auditSourceRecord}
        detail={detail}
      />
    );
  }
  if (selectedRecord.kind === "event") return <EventInspector record={selectedRecord} />;
  if (selectedRecord.kind === "incident") {
    return (
      <IncidentInspector
        record={selectedRecord}
        detail={detail?.kind === "incident" ? detail.detail : null}
      />
    );
  }
  if (selectedRecord.kind === "dispatch") {
    return (
      <DispatchInspector
        record={selectedRecord}
        detail={detail?.kind === "dispatch" ? detail.detail : null}
      />
    );
  }
  return (
    <AuditInspector
      record={selectedRecord}
      sourceRecord={auditSourceRecord}
      detail={detail}
    />
  );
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
  }, [client, detailRequestId, detailRequestKey, detailRequestKind, operatorSession]);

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

  const pageHeader = (
    <header className={styles.historyHeader}>
      <div>
        <p className={styles.historyKicker}>Read-only records / Quezon City</p>
        <h1 id="history-title" className={styles.historyTitle}>History</h1>
        <p className={styles.historyIntro}>
          Review the current public event snapshot and terminal operational detail returned by the system. This is not a complete long-range log or global audit ledger.
        </p>
      </div>
      <p className={styles.historyUpdated}>
        <Clock size={15} weight="bold" aria-hidden="true" />
        {operationalLoading ? "Refreshing operational snapshot" : "No write actions in this workspace"}
      </p>
    </header>
  );

  const tabs = (
    <div className={styles.historyTabs} role="tablist" aria-label="History scope" aria-orientation="horizontal">
      {HISTORY_TABS.map((tab) => {
        const selected = activeTab === tab;
        return (
          <button
            className={`${styles.historyTab} ${selected ? styles.historyTabActive : ""}`}
            id={`history-tab-${tab}`}
            key={tab}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`history-tabpanel-${tab}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => selectTab(tab)}
            onKeyDown={(event) => handleTabKeyDown(event, tab)}
          >
            {HISTORY_TAB_LABELS[tab]}
          </button>
        );
      })}
    </div>
  );

  const searchForm = (
    <form
      className={styles.historyFilters}
      aria-label="Search history records"
      onSubmit={(event) => event.preventDefault()}
    >
      <label className={styles.historySearchLabel} htmlFor="history-search">
        <span>Search {HISTORY_TAB_LABELS[activeTab].toLowerCase()}</span>
        <span className={styles.historySearchControl}>
          <MagnifyingGlass size={16} weight="bold" aria-hidden="true" />
          <input
            id="history-search"
            type="search"
            value={search}
            onChange={(event) => updateSearch(event.target.value)}
            placeholder="Reference, status, actor, or description"
          />
        </span>
      </label>
      <span className={styles.historyCountNote}>
        {model.visibleRecords.length} shown · {scopeCount} in scope
      </span>
    </form>
  );

  const protectedState = (
    <div className={styles.historyProtectedState}>
      {!operatorSession ? (
        <WarningCircle size={28} weight="duotone" aria-hidden="true" />
      ) : protectedUnavailable ? (
        <XCircle size={28} weight="duotone" aria-hidden="true" />
      ) : (
        <SpinnerGap className={styles.historySpinner} size={28} weight="bold" aria-hidden="true" />
      )}
      <h2>
        {!operatorSession
          ? "Operator access required"
          : protectedUnavailable
            ? "History data unavailable"
            : "Loading operational history"}
      </h2>
      <p>
        {!operatorSession
          ? "Incident, dispatch, and selected-record audit history require an operator session."
          : protectedUnavailable
            ? "The authenticated operational snapshot could not be loaded."
            : "Loading terminal incident and dispatch records from the authenticated snapshot."}
      </p>
      {!operatorSession ? (
        <button className={styles.historyPrimaryButton} type="button" onClick={openLogin}>
          Sign in to view history
        </button>
      ) : protectedUnavailable ? (
        <button className={styles.historySecondaryButton} type="button" onClick={() => void loadOperational()}>
          Try again
        </button>
      ) : null}
    </div>
  );

  const publicState = (
    <div className={styles.historyProtectedState}>
      {publicUnavailable ? (
        <XCircle size={28} weight="duotone" aria-hidden="true" />
      ) : (
        <SpinnerGap className={styles.historySpinner} size={28} weight="bold" aria-hidden="true" />
      )}
      <h2>{publicUnavailable ? "Event snapshot unavailable" : "Loading event snapshot"}</h2>
      <p>
        {publicUnavailable
          ? "The public SOS snapshot could not be loaded."
          : "Loading the current public SOS event records."}
      </p>
      {publicUnavailable ? (
        <button className={styles.historySecondaryButton} type="button" onClick={retrySnapshot}>
          Try again
        </button>
      ) : null}
    </div>
  );

  const canRenderRecords = activeTab === "events" ? !loading && !publicUnavailable : Boolean(operatorSession && operationalSnapshot);
  const listEmptyMessage =
    activeTab === "audit" && auditSource
      ? matchingDetail?.loading
        ? "Loading audit rows for the selected record."
        : matchingDetail?.error
          ? "Audit rows could not be loaded for the selected record."
          : search.trim()
            ? "No audit rows match the current search."
            : "No audit rows were returned for the selected record."
      : undefined;

  return (
    <section className={styles.historyPage} aria-labelledby="history-title">
      {pageHeader}
      {tabs}
      <div
        id={`history-tabpanel-${activeTab}`}
        className={styles.historyTabPanel}
        role="tabpanel"
        aria-labelledby={`history-tab-${activeTab}`}
        tabIndex={0}
      >
        {activeTab === "events" && error && events.length > 0 ? (
          <p className={styles.historyInlineNotice} role="status" aria-live="polite">
            The public snapshot reported an issue; showing the last event records available in memory.
          </p>
        ) : null}
        {canRenderRecords ? (
          <>
            {searchForm}
            <div className={styles.historyWorkspaceGrid}>
              <section className={styles.historyListPanel} aria-labelledby="history-record-list-title">
                <header className={styles.historyPanelHeader}>
                  <div>
                    <p className={styles.historyPanelKicker}>{HISTORY_TAB_LABELS[activeTab]}</p>
                    <h2 id="history-record-list-title">Records</h2>
                  </div>
                  <span className={styles.historyPanelCount}>{model.visibleRecords.length}</span>
                </header>
                {activeTab === "audit" && !auditSource ? (
                  <p className={styles.historyEmptyState}>
          Select a terminal incident or dispatch first. Operator Audit only reflects that selected record&apos;s returned timeline.
                  </p>
                ) : (
                  <RecordList
                    records={model.visibleRecords}
                    selectedKey={model.selectedKey}
                    onSelect={selectRecord}
                    search={search}
                    emptyMessage={listEmptyMessage}
                  />
                )}
              </section>
              <aside className={styles.historyInspectorPanel} aria-labelledby="history-inspector-title">
                <header className={styles.historyPanelHeader}>
                  <div>
                    <p className={styles.historyPanelKicker}>Selected record</p>
                    <h2 id="history-inspector-title">Record detail</h2>
                  </div>
                  <FileText size={20} weight="duotone" aria-hidden="true" />
                </header>
                {detailLoading ? (
                  <p className={styles.historyInlineStatus} role="status" aria-live="polite">Loading selected record detail…</p>
                ) : matchingDetail?.error ? (
                  <p className={styles.historyInlineError} role="alert">{matchingDetail.error}</p>
                ) : null}
                <HistoryInspector
                  activeTab={activeTab}
                  selectedRecord={model.selectedRecord}
                  auditSourceRecord={model.auditSourceRecord}
                  detail={matchingDetail?.detail ?? null}
                />
              </aside>
            </div>
          </>
        ) : activeTab === "events" ? (
          publicState
        ) : (
          protectedState
        )}
      </div>
    </section>
  );
}
