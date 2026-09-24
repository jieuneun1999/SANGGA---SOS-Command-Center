"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle,
  Clock,
  FileText,
  MagnifyingGlass,
  MapPin,
  WarningCircle,
} from "@phosphor-icons/react";

import { OperationsClientError } from "../lib/operations-client";
import type {
  OperationalIncident,
  OperationalIncidentDetail,
} from "../lib/operational-types";
import {
  DEFAULT_INCIDENT_FILTERS,
  INCIDENT_PRIORITY_CODES,
  buildIncidentDetailPeopleAffected,
  buildIncidentFilterOptions,
  deriveIncidentsWorkspaceModel,
  humanizeIncidentCode,
  nextIncidentStatus,
  type IncidentFilters,
  type IncidentLifecycleCode,
  type IncidentUnitProjection,
} from "../lib/incidents-workspace-model";

import { useOperations } from "./operations-provider";
import { IncidentMapPreview } from "./incident-map-preview";
import styles from "../app/page.module.css";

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

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "Time unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";
  return new Intl.DateTimeFormat("en-PH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(date) + " UTC";
}

function formatCoordinates(incident: OperationalIncident): string {
  const { latitude, longitude } = incident.coordinates;
  return latitude !== null && longitude !== null && Number.isFinite(latitude) && Number.isFinite(longitude)
    ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
    : "Location unavailable";
}

function actionErrorMessage(error: unknown): string {
  if (error instanceof OperationsClientError) return error.message;
  return "The incident action could not be completed.";
}

function statusLabel(value: string | null | undefined): string {
  return humanizeIncidentCode(value);
}

function incidentKey(incident: OperationalIncident): string {
  return String(incident.incidentId);
}

function detailReference(detail: OperationalIncidentDetail | null): string {
  return detail?.incidentReference ?? "Incident record";
}

function UnitRows({ units }: { units: readonly IncidentUnitProjection[] }) {
  if (units.length === 0) {
    return <p className={styles.incidentEmptyState}>No dispatch assignments for this incident.</p>;
  }

  return (
    <div className={styles.incidentTable} role="table" aria-label="Incident units">
      <div className={styles.incidentTableHeader} role="row">
        <span role="columnheader">Dispatch</span>
        <span role="columnheader">Team / unit</span>
        <span role="columnheader">Status</span>
      </div>
      {units.map((unit) => (
        <div className={styles.incidentTableRow} role="row" key={unit.dispatchId}>
          <span role="cell">
            <strong>{unit.dispatchReference}</strong>
            <small>{unit.vehicle}</small>
          </span>
          <span role="cell">
            <strong>{unit.team}</strong>
            <small>{unit.unit}</small>
          </span>
          <span role="cell">
            <strong>{unit.status}</strong>
            <small>{formatTimestamp(unit.updatedAt)}</small>
          </span>
        </div>
      ))}
    </div>
  );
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
  const [activeTab, setActiveTab] = useState<IncidentTab>("overview");
  const [detail, setDetail] = useState<OperationalIncidentDetail | null>(null);
  const [detailFailure, setDetailFailure] = useState<{
    incidentId: number;
    message: string;
  } | null>(null);
  const [statusTarget, setStatusTarget] = useState<IncidentLifecycleCode | "">("");
  const [statusTargetIncidentId, setStatusTargetIncidentId] = useState<number | null>(null);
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
    const incidentId = model.selectedIncidentId;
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
  const peopleAffected = selectedDetail
    ? buildIncidentDetailPeopleAffected(selectedDetail)
    : null;
  const nextStatusCode = nextIncidentStatus(selectedStatus);
  const effectiveStatusTarget =
    statusTargetIncidentId === model.selectedIncidentId
      ? statusTarget
      : nextStatusCode ?? "";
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
    setDetail(refreshed);
    await loadOperational();
  }

  async function updateStatus(): Promise<void> {
    if (
      !selectedDetail ||
      !operatorSession ||
      !effectiveStatusTarget ||
      effectiveStatusTarget === selectedDetail.statusCode
    ) {
      if (!operatorSession) openLogin();
      return;
    }
    setActionKind("status");
    setActionIncidentId(selectedDetail.incidentId);
    setActionMessage(null);
    setActionError(null);
    try {
      await client.transitionStatus(selectedDetail.incidentId, {
        statusCode: effectiveStatusTarget,
        changeReason: "Operator advanced incident status from the Incidents workspace.",
      });
      await refreshIncident(selectedDetail.incidentId);
      setStatusTarget("");
      setStatusTargetIncidentId(selectedDetail.incidentId);
      setActionMessage("Incident status updated.");
    } catch (error: unknown) {
      setActionError(actionErrorMessage(error));
    } finally {
      setActionKind(null);
    }
  }

  async function updatePriority(): Promise<void> {
    if (
      !selectedDetail ||
      !operatorSession ||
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
    }
  }

  function selectIncident(incidentId: number): void {
    setSelectedIncidentId(incidentId);
    setActiveTab("overview");
    setActionKind(null);
    setActionIncidentId(null);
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
    <section className={styles.incidentsPage} aria-labelledby="incidents-title">
      <header className={styles.incidentsHeader}>
        <div>
          <p className={styles.incidentsKicker}>Operational workspace / Incident records</p>
          <h1 id="incidents-title" className={styles.incidentsTitle}>Incidents</h1>
          <p className={styles.incidentsIntro}>
            Inspect incident context, follow the supported lifecycle, and make only the updates the operations service authorizes.
          </p>
        </div>
        <p className={styles.incidentsHeaderNote}>
          <Clock size={15} weight="bold" aria-hidden="true" />
          Protected operational view
        </p>
      </header>

      {notice ? (
        <div className={styles.incidentsNotice}>
          <p role="status" aria-live="polite">{notice}</p>
          {protectedState === "requires-auth" ? (
            <button className={styles.incidentAccessButton} type="button" onClick={openLogin}>
              Sign in to view
            </button>
          ) : null}
        </div>
      ) : null}

      {protectedState === "ready" ? (
        <div className={styles.incidentsGrid}>
          <aside className={styles.incidentsListPanel} aria-labelledby="incident-list-title">
            <div className={styles.incidentsPanelHeader}>
              <div>
                <p className={styles.incidentsSectionKicker}>Record queue</p>
                <h2 id="incident-list-title">Incident list</h2>
              </div>
              <span className={styles.incidentsCount}>{model.filteredIncidents.length}</span>
            </div>

            <form className={styles.incidentFilters} onSubmit={(event) => event.preventDefault()}>
              <label className={styles.incidentSearchLabel} htmlFor="incident-search">
                <span>Search incidents</span>
                <span className={styles.incidentSearchInput}>
                  <MagnifyingGlass size={15} weight="bold" aria-hidden="true" />
                  <input
                    id="incident-search"
                    type="search"
                    value={filters.search}
                    onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
                    placeholder="Reference or title"
                  />
                </span>
              </label>
              <div className={styles.incidentFilterGrid}>
                <label>
                  <span>Type</span>
                  <select value={filters.type} onChange={(event) => setFilters((current) => ({ ...current, type: event.target.value }))}>
                    <option value="ALL">All types</option>
                    {filterOptions.types.map((value) => <option key={value} value={value}>{humanizeIncidentCode(value)}</option>)}
                  </select>
                </label>
                <label>
                  <span>Priority</span>
                  <select value={filters.priority} onChange={(event) => setFilters((current) => ({ ...current, priority: event.target.value }))}>
                    <option value="ALL">All priorities</option>
                    {filterOptions.priorities.map((value) => <option key={value} value={value}>{humanizeIncidentCode(value)}</option>)}
                  </select>
                </label>
                <label>
                  <span>Status</span>
                  <select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
                    <option value="ALL">All statuses</option>
                    {filterOptions.statuses.map((value) => <option key={value} value={value}>{humanizeIncidentCode(value)}</option>)}
                  </select>
                </label>
              </div>
            </form>

            {model.filteredIncidents.length > 0 ? (
              <ul className={styles.incidentList} aria-label="Incidents matching filters">
                {model.filteredIncidents.map((incident) => {
                  const selected = incident.incidentId === model.selectedIncidentId;
                  return (
                    <li key={incidentKey(incident)}>
                      <button
                        className={`${styles.incidentListItem} ${selected ? styles.incidentListItemActive : ""}`}
                        type="button"
                        aria-current={selected ? "true" : undefined}
                        onClick={() => selectIncident(incident.incidentId)}
                      >
                        <span className={styles.incidentListTopline}>
                          <strong>{incident.incidentReference}</strong>
                          <span
                            className={styles.incidentPriorityBadge}
                            data-priority={incident.priorityCode.trim().toUpperCase()}
                          >
                            {humanizeIncidentCode(incident.priorityCode)}
                          </span>
                        </span>
                        <span className={styles.incidentListTitle}>{incident.title || "Incident details unavailable"}</span>
                        <span className={styles.incidentListMeta}>
                          {humanizeIncidentCode(incident.incidentTypeCode)} · {statusLabel(incident.statusCode)} · {formatTimestamp(incident.latestStatusChangeAt)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className={styles.incidentEmptyState}>No incidents match the current filters.</p>
            )}
          </aside>

          <main className={styles.incidentDetailPanel} aria-labelledby="incident-detail-title">
            {selectedIncident ? (
              <>
                <header className={styles.incidentDetailHeader}>
                  <div>
                    <p className={styles.incidentsSectionKicker}>Selected incident</p>
                    <p className={styles.incidentReference}>{detailReference(selectedDetail)}</p>
                    <h2 id="incident-detail-title">{selectedDetail?.title ?? (selectedIncident.title || "Incident details unavailable")}</h2>
                  </div>
                  <div className={styles.incidentDetailTags} aria-label="Incident status summary">
                    <span
                      className={`${styles.incidentTag} ${styles.incidentPriorityBadge}`}
                      data-priority={selectedPriority?.trim().toUpperCase() ?? "UNKNOWN"}
                    >
                      {humanizeIncidentCode(selectedPriority)}
                    </span>
                    <span
                      className={`${styles.incidentTag} ${styles.incidentStatusBadge}`}
                      data-status={selectedStatus?.trim().toUpperCase() ?? "UNKNOWN"}
                    >
                      {statusLabel(selectedStatus)}
                    </span>
                  </div>
                </header>

                <div className={styles.incidentTabs} role="tablist" aria-label="Incident detail sections">
                  {INCIDENT_TABS.map((tab) => (
                    <button
                      className={`${styles.incidentTab} ${activeTab === tab.key ? styles.incidentTabActive : ""}`}
                      id={`incident-tab-${tab.key}`}
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.key}
                      aria-controls={`incident-tabpanel-${tab.key}`}
                      onClick={() => setActiveTab(tab.key)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {detailLoading ? (
                  <p className={styles.incidentInlineStatus} role="status" aria-live="polite">Loading incident detail…</p>
                ) : detailError ? (
                  <p className={styles.incidentInlineError} role="alert">{detailError}</p>
                ) : null}

                {activeTab === "overview" ? (
                  <div className={styles.incidentTabPanel} id="incident-tabpanel-overview" role="tabpanel" aria-labelledby="incident-tab-overview">
                    <div className={styles.incidentFacts}>
                      <div>
                        <span>Source / reports</span>
                        {selectedDetail?.linkedReports.length ? (
                          <strong>{selectedDetail.linkedReports.length} linked SOS report{selectedDetail.linkedReports.length === 1 ? "" : "s"}</strong>
                        ) : selectedDetail ? (
                          <strong>No linked reports returned</strong>
                        ) : (
                          <strong>Loading report context</strong>
                        )}
                      </div>
                      <div>
                        <span>People affected</span>
                        <strong>{detailLoading ? "Loading" : peopleAffected === null ? "Not recorded" : peopleAffected}</strong>
                      </div>
                      <div>
                        <span>Last status change</span>
                        <strong>{formatTimestamp(selectedDetail?.latestStatusChangeAt ?? selectedIncident.latestStatusChangeAt)}</strong>
                      </div>
                    </div>

                    {selectedDetail?.linkedReports.length ? (
                      <div className={styles.incidentReportContext}>
                        <span className={styles.incidentFieldLabel}>Linked report references</span>
                        <p>{selectedDetail.linkedReports.map((report) => report.sosReference).join(" · ")}</p>
                      </div>
                    ) : null}

                    <div className={styles.incidentNarrativeGrid}>
                      <section className={styles.incidentNarrative} aria-labelledby="incident-summary-title">
                        <p className={styles.incidentFieldLabel}>Summary</p>
                        <h3 id="incident-summary-title">{selectedDetail?.summary ?? selectedIncident.summary ?? "Summary unavailable."}</h3>
                      </section>
                      <section className={styles.incidentLocation} aria-labelledby="incident-location-title">
                        <div className={styles.incidentLocationHeader}>
                          <div>
                            <p className={styles.incidentFieldLabel}>Location</p>
                            <h3 id="incident-location-title"><MapPin size={15} weight="bold" aria-hidden="true" /> Quezon City coordinates</h3>
                          </div>
                          <span>{formatCoordinates(selectedDetail ?? selectedIncident)}</span>
                        </div>
                        <IncidentMapPreview incident={selectedDetail ?? selectedIncident} />
                      </section>
                    </div>

                    <section className={styles.incidentLifecycle} aria-labelledby="incident-lifecycle-title">
                      <div className={styles.incidentSubsectionHeader}>
                        <div>
                          <p className={styles.incidentFieldLabel}>Supported progression</p>
                          <h3 id="incident-lifecycle-title">Lifecycle</h3>
                        </div>
                        <ArrowRight size={16} weight="bold" aria-hidden="true" />
                      </div>
                      <ol className={styles.incidentLifecycleList}>
                        {selectedLifecycle.map((step) => (
                          <li className={`${styles.incidentLifecycleStep} ${styles[`incidentLifecycle${step.state.charAt(0).toUpperCase()}${step.state.slice(1)}`]}`} key={step.code}>
                            <span aria-hidden="true">{step.state === "complete" ? <CheckCircle size={17} weight="fill" /> : step.state === "current" ? <span className={styles.incidentLifecycleDot} /> : <span className={styles.incidentLifecycleEmpty} />}</span>
                            <span>{step.label}</span>
                          </li>
                        ))}
                      </ol>
                    </section>
                  </div>
                ) : activeTab === "timeline" ? (
                  <div className={styles.incidentTabPanel} id="incident-tabpanel-timeline" role="tabpanel" aria-labelledby="incident-tab-timeline">
                    {selectedDetail?.timeline.length ? (
                      <ol className={styles.incidentTimeline}>
                        {selectedDetail.timeline.map((event) => (
                          <li key={event.eventId}>
                            <span className={styles.incidentTimelineMarker} aria-hidden="true" />
                            <div>
                              <strong>{humanizeIncidentCode(event.actionType)}</strong>
                              <span>{event.priorStatusCode ? `${humanizeIncidentCode(event.priorStatusCode)} → ` : ""}{humanizeIncidentCode(event.statusCode)}</span>
                              <small>{event.reason || "No reason recorded"} · {formatTimestamp(event.occurredAt)}</small>
                            </div>
                          </li>
                        ))}
                      </ol>
                    ) : selectedDetail ? (
                      <p className={styles.incidentEmptyState}>No timeline events returned for this incident.</p>
                    ) : (
                      <p className={styles.incidentEmptyState}>Timeline loads with incident detail.</p>
                    )}
                  </div>
                ) : activeTab === "units" ? (
                  <div className={styles.incidentTabPanel} id="incident-tabpanel-units" role="tabpanel" aria-labelledby="incident-tab-units">
                    <UnitRows units={model.units} />
                  </div>
                ) : (
                  <div className={styles.incidentTabPanel} id="incident-tabpanel-reports" role="tabpanel" aria-labelledby="incident-tab-reports">
                    {selectedDetail?.linkedReports.length ? (
                      <ul className={styles.incidentReportsList}>
                        {selectedDetail.linkedReports.map((report) => (
                          <li key={report.sosReportId}>
                            <div>
                              <strong>{report.sosReference}</strong>
                              <span>{humanizeIncidentCode(report.emergencyType)} · {humanizeIncidentCode(report.statusCode)} · {report.linkType}</span>
                            </div>
                            <small>{report.peopleCount === null ? "People count not recorded" : `${report.peopleCount} people reported`} · {formatTimestamp(report.receivedAt ?? report.reportedAt)}</small>
                          </li>
                        ))}
                      </ul>
                    ) : selectedDetail ? (
                      <p className={styles.incidentEmptyState}>No linked SOS reports returned for this incident.</p>
                    ) : (
                      <p className={styles.incidentEmptyState}>Reports load with incident detail.</p>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className={styles.incidentEmptyWorkspace}>
                <WarningCircle size={24} weight="regular" aria-hidden="true" />
                <h2 id="incident-detail-title">No incident selected</h2>
                <p>Choose a record from the filtered incident list to inspect its operational context.</p>
              </div>
            )}
          </main>

          <aside className={styles.incidentActionsPanel} aria-labelledby="incident-actions-title">
            <div className={styles.incidentsPanelHeader}>
              <div>
                <p className={styles.incidentsSectionKicker}>Operator controls</p>
                <h2 id="incident-actions-title">Current status</h2>
              </div>
              <WarningCircle size={19} weight="regular" aria-hidden="true" />
            </div>
            {selectedIncident ? (
              <>
                <dl className={styles.incidentCurrentFacts}>
                  <div>
                    <dt>Status</dt>
                    <dd
                      className={styles.incidentStatusBadge}
                      data-status={selectedStatus?.trim().toUpperCase() ?? "UNKNOWN"}
                    >
                      {statusLabel(selectedStatus)}
                    </dd>
                  </div>
                  <div>
                    <dt>Priority</dt>
                    <dd
                      className={styles.incidentPriorityBadge}
                      data-priority={selectedPriority?.trim().toUpperCase() ?? "UNKNOWN"}
                    >
                      {humanizeIncidentCode(selectedPriority)}
                    </dd>
                  </div>
                  <div><dt>Active dispatches</dt><dd>{selectedIncident.activeDispatchCount}</dd></div>
                </dl>

                <section className={styles.incidentActionGroup} aria-labelledby="incident-status-action-title">
                  <p className={styles.incidentFieldLabel} id="incident-status-action-title">Update Status</p>
                  <label htmlFor="incident-status-target">Next supported status</label>
                  <select
                    id="incident-status-target"
                    value={effectiveStatusTarget}
                    disabled={!selectedDetail || !nextStatusCode || actionKind !== null}
                    onChange={(event) => {
                      setStatusTargetIncidentId(model.selectedIncidentId);
                      setStatusTarget(event.target.value as IncidentLifecycleCode | "");
                    }}
                  >
                    <option value="">{nextIncidentStatus(selectedStatus) ? "Select next status" : "No further transition"}</option>
                    {nextIncidentStatus(selectedStatus) ? <option value={nextIncidentStatus(selectedStatus) ?? ""}>{statusLabel(nextIncidentStatus(selectedStatus))}</option> : null}
                  </select>
                  <button
                    className={styles.incidentActionButton}
                    type="button"
                    disabled={!selectedDetail || !effectiveStatusTarget || effectiveStatusTarget === selectedDetail.statusCode || actionKind !== null}
                    onClick={() => void updateStatus()}
                  >
                    {actionKind === "status" ? "Updating…" : "Update Status"}
                  </button>
                </section>

                <section className={styles.incidentActionGroup} aria-labelledby="incident-priority-action-title">
                  <p className={styles.incidentFieldLabel} id="incident-priority-action-title">Set Priority</p>
                  <label htmlFor="incident-priority-target">Incident priority</label>
                  <select
                    id="incident-priority-target"
                    value={effectivePriorityTarget}
                    disabled={!selectedDetail || actionKind !== null}
                    onChange={(event) => {
                      setPriorityTargetIncidentId(model.selectedIncidentId);
                      setPriorityTarget(event.target.value);
                    }}
                  >
                    {INCIDENT_PRIORITY_CODES.map((priority) => <option key={priority} value={priority}>{humanizeIncidentCode(priority)}</option>)}
                  </select>
                  <button
                    className={styles.incidentActionButton}
                    type="button"
                    disabled={!selectedDetail || !effectivePriorityTarget || effectivePriorityTarget === selectedDetail.priorityCode || actionKind !== null}
                    onClick={() => void updatePriority()}
                  >
                    {actionKind === "priority" ? "Updating…" : "Set Priority"}
                  </button>
                </section>

                {actionIncidentId === model.selectedIncidentId && actionMessage ? <p className={styles.incidentActionSuccess} role="status" aria-live="polite"><CheckCircle size={15} weight="fill" aria-hidden="true" />{actionMessage}</p> : null}
                {actionIncidentId === model.selectedIncidentId && actionError ? <p className={styles.incidentActionError} role="alert"><WarningCircle size={15} weight="fill" aria-hidden="true" />{actionError}</p> : null}
              </>
            ) : (
              <p className={styles.incidentEmptyState}>Select an incident to view supported actions.</p>
            )}
            <p className={styles.incidentActionsNote}>Only status progression and priority changes are wired in this workspace. Assignment, notes, escalation, and attachments are not available here.</p>
          </aside>
        </div>
      ) : (
        <div className={styles.incidentProtectedEmpty}>
          <FileText size={24} weight="regular" aria-hidden="true" />
          <h2>Incident workspace unavailable</h2>
          <p>{notice ?? "Sign in to load incident records."}</p>
        </div>
      )}
    </section>
  );
}
