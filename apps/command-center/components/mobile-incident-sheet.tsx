"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, CaretRight, Clock, X } from "@phosphor-icons/react";

import type { OperationsAlert } from "../lib/operations-types";
import {
  buildIncidentSurfaceModel,
  getIncidentLocationLabel,
  type IncidentSurfaceContext,
} from "./live-operations-model";
import styles from "../app/page.module.css";
import { compactReferences } from "../lib/display-format";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex=\"-1\"])",
].join(",");

function focusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}

function isFocusableElement(element: HTMLElement | null): element is HTMLElement {
  if (!element || !element.isConnected || element.matches("[aria-hidden=\"true\"]")) {
    return false;
  }
  if (!element.matches(FOCUSABLE_SELECTOR)) return false;
  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden";
}

function focusIfAvailable(element: HTMLElement | null): boolean {
  if (!isFocusableElement(element)) return false;
  element.focus();
  return document.activeElement === element;
}

function formatIncidentTime(value?: string | null): string {
  if (!value) return "Time not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time not recorded";
  return new Intl.DateTimeFormat("en-PH", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function useMobileSheetFocus(
  open: boolean,
  containerRef: React.RefObject<HTMLElement | null>,
  onClose: () => void,
  fallbackFocusId: string,
) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open || !window.matchMedia("(max-width: 760px)").matches) return;
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => {
      const first = containerRef.current?.querySelector<HTMLElement>("[data-sheet-initial-focus]");
      first?.focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !containerRef.current) return;
      const focusable = focusableElements(containerRef.current);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
      window.requestAnimationFrame(() => {
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
        if (focusIfAvailable(returnFocus)) return;
        focusIfAvailable(document.getElementById(fallbackFocusId));
      });
    };
  }, [containerRef, fallbackFocusId, open]);
}

export type MobileIncidentSheetProps = {
  alert: OperationsAlert;
  context?: IncidentSurfaceContext;
  onOpenOperations: () => void;
  onClose: () => void;
};

export function MobileIncidentSheet({
  alert,
  context,
  onOpenOperations,
  onClose,
}: MobileIncidentSheetProps) {
  const [expanded, setExpanded] = useState(false);
  const sheetRef = useRef<HTMLElement>(null);
  const model = buildIncidentSurfaceModel(alert, context);
  useMobileSheetFocus(true, sheetRef, onClose, "mobile-alerts-trigger");

  return (
    <div className={styles.mobileSheetBackdrop}>
      <section
        ref={sheetRef}
        className={`${styles.mobileIncidentSheet} ${expanded ? styles.mobileIncidentSheetExpanded : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-incident-sheet-title"
      >
        <div className={styles.mobileSheetHeader}>
          <button
            className={styles.mobileSheetHandle}
            type="button"
            aria-expanded={expanded}
            aria-controls="mobile-incident-sheet-body"
            data-sheet-initial-focus
            onClick={() => setExpanded((value) => !value)}
          >
            <span className={styles.mobileSheetHandleGrip} aria-hidden="true" />
            <span className={styles.mobileSheetHandleLabel}>{expanded ? "Collapse incident" : "Expand incident"}</span>
          </button>
          <button className={styles.mobileSheetClose} type="button" onClick={onClose}>
            <X size={15} weight="bold" aria-hidden="true" />
            CLOSE
          </button>
        </div>

        <div className={styles.mobileSheetBody} id="mobile-incident-sheet-body">
          <div className={styles.mobileSheetTitleRow}>
            <div>
              <span className={styles.eyebrow}>{model.type} · {model.severity}</span>
              <h2 id="mobile-incident-sheet-title">{compactReferences(model.reference)}</h2>
              <p>{model.location}</p>
            </div>
            <span className={styles.mobileSheetStatus}>{model.status}</span>
          </div>

          {expanded ? (
            <>
              <dl className={styles.mobileSheetFacts}>
                <div><dt>STATUS</dt><dd>{model.status}</dd></div>
                <div><dt>ASSIGNED TEAM</dt><dd>{model.assignedTeam}</dd></div>
                <div><dt>UNIT</dt><dd>{model.assignedUnit}</dd></div>
                <div><dt>VEHICLE</dt><dd>{model.vehicle}</dd></div>
                <div><dt>ETA</dt><dd>{model.eta}</dd></div>
              </dl>

              <div className={styles.mobileSheetActions}>
                <button className={styles.mobileSheetPrimary} type="button" onClick={onOpenOperations}>
                  <ArrowUpRight size={15} weight="bold" aria-hidden="true" />
                  {model.primaryAction}
                </button>
                <button className={styles.mobileSheetSecondary} type="button" onClick={onClose}>CLOSE</button>
              </div>
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}

export type MobileAlertsSheetProps = {
  alerts: OperationsAlert[];
  selectedAlertId: string | null;
  onSelectAlert: (alertId: string) => void;
  onClose: () => void;
};

export function MobileAlertsSheet({
  alerts,
  selectedAlertId,
  onSelectAlert,
  onClose,
}: MobileAlertsSheetProps) {
  const sheetRef = useRef<HTMLElement>(null);
  useMobileSheetFocus(true, sheetRef, onClose, "mobile-alerts-trigger");

  return (
    <div className={styles.mobileSheetBackdrop}>
      <section
        ref={sheetRef}
        className={styles.mobileAlertsSheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-alerts-sheet-title"
      >
        <div className={styles.mobileSheetHeader}>
          <div>
            <span className={styles.eyebrow}>LIVE OPERATIONS</span>
            <h2 id="mobile-alerts-sheet-title">Alerts ({alerts.length})</h2>
          </div>
          <button
            className={styles.mobileSheetClose}
            type="button"
            data-sheet-initial-focus
            onClick={onClose}
          >
            <X size={15} weight="bold" aria-hidden="true" />
            CLOSE
          </button>
        </div>
        <ul className={styles.mobileAlertsList}>
          {alerts.length === 0 ? (
            <li className={styles.mobileAlertsEmpty}>No committed reports match the current filter.</li>
          ) : alerts.map((alert) => {
            const selected = selectedAlertId === alert.id;
            return (
              <li key={alert.id}>
                <button
                  className={`${styles.mobileAlertRow} ${selected ? styles.mobileAlertRowSelected : ""}`}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    onSelectAlert(alert.id);
                    onClose();
                  }}
                >
                  <span>
                    <strong>{alert.emergencyType}</strong>
                    <small>{getIncidentLocationLabel(alert)}</small>
                    <small><Clock size={12} weight="bold" aria-hidden="true" /> {formatIncidentTime(alert.receivedAt || alert.reportedAt)} · {alert.status}</small>
                  </span>
                  <CaretRight size={17} weight="bold" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
