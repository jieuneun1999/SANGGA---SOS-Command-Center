"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle,
  Clock,
  MagnifyingGlass,
  SpinnerGap,
  Truck,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";

import { OperationsClientError } from "../lib/operations-client";
import type {
  OperationalDispatch,
  OperationalDispatchDetail,
} from "../lib/operational-types";
import {
  buildDispatchLifecycle,
  buildDispatchProjection,
  DEFAULT_DISPATCH_FILTERS,
  deriveDispatchesWorkspaceModel,
  humanizeDispatchCode,
  nextDispatchAction,
  type DispatchAction,
  type DispatchFilters,
} from "../lib/dispatches-workspace-model";

import { useOperations } from "./operations-provider";
import styles from "../app/page.module.css";

const EMPTY_DISPATCHES: readonly OperationalDispatch[] = [];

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

function actionErrorMessage(error: unknown): string {
  if (error instanceof OperationsClientError) return error.message;
  return "The dispatch action could not be completed.";
}

function dispatchKey(dispatch: OperationalDispatch): string {
  return String(dispatch.dispatchId);
}

function listEmptyMessage(
  kind: "pending" | "active",
  hasFilters: boolean,
): string {
  if (hasFilters) return "No dispatches match the current filter.";
  return kind === "pending"
    ? "No recommended dispatches are waiting for approval."
    : "No active assignments are currently in progress.";
}

function DetailNotice({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "error";
}) {
  return (
    <p
      className={tone === "error" ? styles.dispatchesDetailError : styles.dispatchesDetailNotice}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </p>
  );
}

function DispatchList({
  dispatches,
  selectedDispatchId,
  onSelect,
  emptyMessage,
  label,
}: {
  dispatches: readonly OperationalDispatch[];
  selectedDispatchId: number | null;
  onSelect: (dispatchId: number) => void;
  emptyMessage: string;
  label: string;
}) {
  if (dispatches.length === 0) {
    return <p className={styles.dispatchesEmptyState}>{emptyMessage}</p>;
  }

  return (
    <ul className={styles.dispatchesList} aria-label={label}>
      {dispatches.map((dispatch) => {
        const selected = dispatch.dispatchId === selectedDispatchId;
        return (
          <li key={dispatchKey(dispatch)}>
            <button
              className={`${styles.dispatchesListItem} ${
                selected ? styles.dispatchesListItemSelected : ""
              }`}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(dispatch.dispatchId)}
            >
              <span className={styles.dispatchesListTopline}>
                <strong>{dispatch.dispatchReference}</strong>
                <span className={styles.dispatchesStatus} data-status={dispatch.statusCode}>
                  {humanizeDispatchCode(dispatch.statusCode)}
                </span>
              </span>
              <span className={styles.dispatchesListIncident}>{dispatch.incidentReference}</span>
              <span className={styles.dispatchesListAssignment}>
                <span>{dispatch.teamCode?.trim() || "Team unassigned"}</span>
                <span>{dispatch.responderCode?.trim() || "Unit unassigned"}</span>
              </span>
              <span className={styles.dispatchesListTime}>
                <Clock size={13} weight="bold" aria-hidden="true" />
                {formatTimestamp(dispatch.updatedAt ?? dispatch.requestedAt)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Lifecycle({
  steps,
}: {
  steps: ReturnType<typeof buildDispatchLifecycle>;
}) {
  if (steps.length === 0) return null;

  return (
    <ol className={styles.dispatchesLifecycle} aria-label="Dispatch lifecycle">
      {steps.map((step) => (
        <li
          className={`${styles.dispatchesLifecycleStep} ${
            step.state === "complete"
              ? styles.dispatchesLifecycleComplete
              : step.state === "current"
                ? styles.dispatchesLifecycleCurrent
                : ""
          }`}
          key={step.code}
        >
          <span className={styles.dispatchesLifecycleMarker} aria-hidden="true">
            {step.state === "complete" ? <CheckCircle size={15} weight="fill" /> : null}
          </span>
          <span>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

export function DispatchesWorkspace() {
  const {
    client,
    operatorSession,
    operationalSnapshot,
    operationalLoading,
    openLogin,
    loadOperational,
  } = useOperations();
  const [filters, setFilters] = useState<DispatchFilters>(DEFAULT_DISPATCH_FILTERS);
  const [selectedDispatchId, setSelectedDispatchId] = useState<number | null>(null);
  const [detail, setDetail] = useState<OperationalDispatchDetail | null>(null);
  const [detailFailure, setDetailFailure] = useState<{
    dispatchId: number;
    message: string;
  } | null>(null);
  const [actionKind, setActionKind] = useState<Exclude<DispatchAction, null>["action"] | null>(null);
  const [actionDispatchId, setActionDispatchId] = useState<number | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const dispatches = operationalSnapshot?.dispatches ?? EMPTY_DISPATCHES;
  const model = useMemo(
    () =>
      deriveDispatchesWorkspaceModel({
        dispatches,
        filters,
        selectedDispatchId,
      }),
    [dispatches, filters, selectedDispatchId],
  );

  useEffect(() => {
    const dispatchId = model.selectedDispatchId;
    if (!operatorSession || dispatchId === null) return;

    let current = true;
    void client
      .fetchDispatchDetail(dispatchId)
      .then((nextDetail) => {
        if (!current) return;
        setDetail(nextDetail);
        setDetailFailure((previous) =>
          previous?.dispatchId === dispatchId ? null : previous,
        );
      })
      .catch((error: unknown) => {
        if (!current) return;
        setDetailFailure({ dispatchId, message: actionErrorMessage(error) });
      });

    return () => {
      current = false;
    };
  }, [client, model.selectedDispatchId, operatorSession]);

  const selectedDispatch = model.selectedDispatch;
  const selectedDetail = detail?.dispatchId === model.selectedDispatchId ? detail : null;
  const selectedRecord = selectedDetail ?? selectedDispatch;
  const selectedProjection = selectedRecord ? buildDispatchProjection(selectedRecord) : null;
  const selectedLifecycle = selectedRecord
    ? buildDispatchLifecycle(selectedRecord.statusCode)
    : [];
  const selectedAction = selectedRecord ? nextDispatchAction(selectedRecord.statusCode) : null;
  const detailError =
    detailFailure?.dispatchId === model.selectedDispatchId ? detailFailure.message : null;
  const detailLoading =
    operatorSession !== null &&
    model.selectedDispatchId !== null &&
    selectedDetail === null &&
    detailError === null;
  const actionBusy =
    actionDispatchId === model.selectedDispatchId && actionKind !== null;
  const hasFilters = filters.search.trim().length > 0 || filters.status !== "ALL";

  async function handleProgress() {
    const dispatchId = model.selectedDispatchId;
    if (!operatorSession || dispatchId === null || !selectedAction || actionBusy) {
      if (!operatorSession) openLogin();
      return;
    }

    setActionKind(selectedAction.action);
    setActionDispatchId(dispatchId);
    setActionMessage(null);
    setActionError(null);

    try {
      await client.progressDispatch(dispatchId, selectedAction.action);
      const refreshedDetail = await client.fetchDispatchDetail(dispatchId);
      setDetail(refreshedDetail);
      await loadOperational();
      setActionMessage(`${selectedAction.label} completed.`);
    } catch (error: unknown) {
      setActionError(actionErrorMessage(error));
    } finally {
      setActionKind(null);
      setActionDispatchId(null);
    }
  }

  const pageHeader = (
    <header className={styles.dispatchesHeader}>
      <div>
        <p className={styles.dispatchesKicker}>Operational movement / Quezon City</p>
        <h1 id="dispatches-title" className={styles.dispatchesTitle}>
          Dispatches
        </h1>
        <p className={styles.dispatchesIntro}>
          Review pending assignments, active movement, and the next supported lifecycle action.
        </p>
      </div>
      <p className={styles.dispatchesUpdated}>
        <Clock size={15} weight="bold" aria-hidden="true" />
        {operationalLoading ? "Refreshing operational snapshot" : "Snapshot follows the operations feed"}
      </p>
    </header>
  );

  if (!operatorSession) {
    return (
      <section className={styles.dispatchesPage} aria-labelledby="dispatches-title">
        {pageHeader}
        <div className={styles.dispatchesProtectedState}>
          <WarningCircle size={28} weight="duotone" aria-hidden="true" />
          <h2>Operator access required</h2>
          <p>Dispatch assignments and lifecycle controls require an operator session.</p>
          <button className={styles.dispatchesPrimaryButton} type="button" onClick={openLogin}>
            Sign in to view dispatches
          </button>
        </div>
      </section>
    );
  }

  if (!operationalSnapshot) {
    return (
      <section className={styles.dispatchesPage} aria-labelledby="dispatches-title">
        {pageHeader}
        <div className={styles.dispatchesProtectedState}>
          {operationalLoading ? (
            <SpinnerGap className={styles.dispatchesSpinner} size={28} weight="bold" aria-hidden="true" />
          ) : (
            <XCircle size={28} weight="duotone" aria-hidden="true" />
          )}
          <h2>{operationalLoading ? "Loading dispatches" : "Dispatch data unavailable"}</h2>
          <p>
            {operationalLoading
              ? "Loading the latest authenticated operational snapshot."
              : "The authenticated operational snapshot could not be loaded."}
          </p>
          {!operationalLoading ? (
            <button className={styles.dispatchesSecondaryButton} type="button" onClick={() => void loadOperational()}>
              Try again
            </button>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section className={styles.dispatchesPage} aria-labelledby="dispatches-title">
      {pageHeader}

      <form
        className={styles.dispatchesFilters}
        aria-label="Filter dispatches"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className={styles.dispatchesSearchField}>
          <span>Search</span>
          <span className={styles.dispatchesSearchControl}>
            <MagnifyingGlass size={16} weight="bold" aria-hidden="true" />
            <input
              type="search"
              value={filters.search}
              onChange={(event) => setFilters((previous) => ({ ...previous, search: event.target.value }))}
              placeholder="Dispatch, incident, team, or unit"
            />
          </span>
        </label>
        <label className={styles.dispatchesFilterField}>
          <span>Status</span>
          <select
            value={filters.status}
            onChange={(event) => setFilters((previous) => ({ ...previous, status: event.target.value }))}
          >
            <option value="ALL">All statuses</option>
            <option value="RECOMMENDED">Recommended</option>
            <option value="APPROVED">Approved</option>
            <option value="EN_ROUTE">En route</option>
            <option value="ARRIVED">Arrived</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </label>
        {hasFilters ? (
          <button
            className={styles.dispatchesClearButton}
            type="button"
            onClick={() => setFilters(DEFAULT_DISPATCH_FILTERS)}
          >
            Clear filters
          </button>
        ) : null}
      </form>

      <dl className={styles.dispatchesCountStrip} aria-label="Dispatch status counts">
        <div>
          <dt>Pending</dt>
          <dd>{model.counts.pending}</dd>
        </div>
        <div>
          <dt>Active</dt>
          <dd>{model.counts.active}</dd>
        </div>
        <div>
          <dt>En Route</dt>
          <dd>{model.counts.enRoute}</dd>
        </div>
        <div>
          <dt>On Scene</dt>
          <dd>{model.counts.onScene}</dd>
        </div>
      </dl>

      <div className={styles.dispatchesGrid}>
        <section className={styles.dispatchesPanel} aria-labelledby="dispatches-pending-title">
          <header className={styles.dispatchesPanelHeader}>
            <div>
              <p className={styles.dispatchesSectionKicker}>Awaiting approval</p>
              <h2 id="dispatches-pending-title">Pending Dispatches</h2>
            </div>
            <span className={styles.dispatchesPanelCount}>{model.pending.length}</span>
          </header>
          <DispatchList
            dispatches={model.pending}
            selectedDispatchId={model.selectedDispatchId}
            onSelect={setSelectedDispatchId}
            emptyMessage={listEmptyMessage("pending", hasFilters)}
            label="Pending dispatches"
          />
          {model.terminal.length > 0 ? (
            <p className={styles.dispatchesQuietNote}>
              {model.terminal.length} terminal dispatch{model.terminal.length === 1 ? "" : "es"} remain in the operational record.
            </p>
          ) : null}
          {model.unknown.length > 0 ? (
            <p className={styles.dispatchesQuietNote}>
              {model.unknown.length} dispatch{model.unknown.length === 1 ? " has" : "es have"} an unrecognized status and is not grouped above.
            </p>
          ) : null}
        </section>

        <section className={styles.dispatchesPanel} aria-labelledby="dispatches-active-title">
          <header className={styles.dispatchesPanelHeader}>
            <div>
              <p className={styles.dispatchesSectionKicker}>Current movement</p>
              <h2 id="dispatches-active-title">Active Assignments</h2>
            </div>
            <span className={styles.dispatchesPanelCount}>{model.active.length}</span>
          </header>
          <DispatchList
            dispatches={model.active}
            selectedDispatchId={model.selectedDispatchId}
            onSelect={setSelectedDispatchId}
            emptyMessage={listEmptyMessage("active", hasFilters)}
            label="Active dispatch assignments"
          />
        </section>

        <aside className={`${styles.dispatchesPanel} ${styles.dispatchesSelectedPanel}`} aria-labelledby="dispatches-selected-title">
          <header className={styles.dispatchesPanelHeader}>
            <div>
              <p className={styles.dispatchesSectionKicker}>Assignment record</p>
              <h2 id="dispatches-selected-title">Selected Dispatch</h2>
            </div>
            <Truck size={20} weight="duotone" aria-hidden="true" />
          </header>

          {selectedProjection ? (
            <div className={styles.dispatchesSelectedContent}>
              <div className={styles.dispatchesSelectedIdentity}>
                <span>{selectedProjection.dispatchReference}</span>
                <strong>{selectedProjection.incidentReference}</strong>
                <em data-status={selectedProjection.statusCode}>{selectedProjection.statusLabel}</em>
              </div>

              <dl className={styles.dispatchesFacts}>
                <div>
                  <dt>Team</dt>
                  <dd>{selectedProjection.team}</dd>
                </div>
                <div>
                  <dt>Responder / unit</dt>
                  <dd>{selectedProjection.unit}</dd>
                </div>
                <div>
                  <dt>Vehicle</dt>
                  <dd>{selectedProjection.vehicle}</dd>
                </div>
                <div>
                  <dt>Requested</dt>
                  <dd>{formatTimestamp(selectedProjection.requestedAt)}</dd>
                </div>
                <div>
                  <dt>Updated</dt>
                  <dd>{formatTimestamp(selectedProjection.updatedAt)}</dd>
                </div>
                <div>
                  <dt>ETA</dt>
                  <dd>{selectedProjection.eta}</dd>
                </div>
              </dl>

              {detailLoading ? <DetailNotice>Loading dispatch detail.</DetailNotice> : null}
              {detailError ? <DetailNotice tone="error">{detailError}</DetailNotice> : null}

              <div className={styles.dispatchesLifecycleBlock}>
                <h3>Lifecycle</h3>
                <Lifecycle steps={selectedLifecycle} />
              </div>

              <div className={styles.dispatchesActionBlock}>
                {selectedAction ? (
                  <>
                    <button
                      className={styles.dispatchesPrimaryButton}
                      type="button"
                      onClick={() => void handleProgress()}
                      disabled={selectedDetail === null || Boolean(actionBusy)}
                    >
                      {actionBusy ? "Updating dispatch…" : selectedAction.label}
                    </button>
                    <p className={styles.dispatchesActionHint}>
                      This advances the existing dispatch lifecycle only.
                    </p>
                  </>
                ) : selectedProjection.statusCode === "RECOMMENDED" ? (
                  <>
                    <p className={styles.dispatchesActionHint}>
                      Approval and resource reservation remain in Live Operations deep controls.
                    </p>
                    <Link className={styles.dispatchesSecondaryButton} href="/">
                      Open Live Operations <ArrowRight size={14} weight="bold" aria-hidden="true" />
                    </Link>
                  </>
                ) : selectedProjection.statusCode === "COMPLETED" || selectedProjection.statusCode === "CANCELLED" ? (
                  <p className={styles.dispatchesActionHint}>This dispatch is terminal and read-only here.</p>
                ) : (
                  <p className={styles.dispatchesActionHint}>No supported forward action is available for this status.</p>
                )}
                {actionMessage ? <p className={styles.dispatchesActionSuccess} role="status">{actionMessage}</p> : null}
                {actionError ? <p className={styles.dispatchesActionError} role="alert">{actionError}</p> : null}
              </div>
            </div>
          ) : (
            <div className={styles.dispatchesSelectedEmpty}>
              <Truck size={26} weight="duotone" aria-hidden="true" />
              <p>Select a pending or active dispatch to inspect its assignment record.</p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
