import type { OperationalEvent } from "./operations-client";

export type ReconciliationTrigger = "event" | "reconnect" | "command";

export type ReconciliationCursor = {
  eventKeys: string[];
  entityVersions: Record<string, number>;
};

export type ReconciliationIntent = {
  accepted: boolean;
  refreshSnapshot: boolean;
  refetchIncidentId: number | null;
  refetchDispatchId: number | null;
};

export function createReconciliationCursor(): ReconciliationCursor {
  return { eventKeys: [], entityVersions: {} };
}

type ReconciliationInput = {
  trigger: ReconciliationTrigger;
  event?: OperationalEvent;
  selectedIncidentId: number | null;
  selectedDispatchId: number | null;
};

type ReconciliationResult = {
  cursor: ReconciliationCursor;
  intent: ReconciliationIntent;
};

function positiveId(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value
    : null;
}

function eventEntityKey(event: OperationalEvent): string {
  return `${event.eventName}:${positiveId(event.entityId) ?? "unknown"}`;
}

function eventKey(event: OperationalEvent): string {
  return (
    event.eventId?.trim() ||
    [event.eventName, event.entityId ?? "", event.entityVersion ?? "", event.updatedAt ?? "", event.occurredAt ?? ""].join(":")
  );
}

function eventVersion(event: OperationalEvent): number {
  if (typeof event.entityVersion === "number" && Number.isFinite(event.entityVersion)) {
    return event.entityVersion;
  }
  const timestamp = Date.parse(event.updatedAt ?? event.occurredAt ?? "");
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function selectedDetailIds(
  event: OperationalEvent,
  selectedIncidentId: number | null,
  selectedDispatchId: number | null,
): Pick<ReconciliationIntent, "refetchIncidentId" | "refetchDispatchId"> {
  const entityId = positiveId(event.entityId);
  if (event.eventName.startsWith("incident.") && entityId === selectedIncidentId) {
    return { refetchIncidentId: selectedIncidentId, refetchDispatchId: null };
  }
  if (event.eventName.startsWith("dispatch.") && entityId === selectedDispatchId) {
    return { refetchIncidentId: null, refetchDispatchId: selectedDispatchId };
  }
  if (event.eventName === "resource.allocation.updated") {
    const dispatchId = positiveId(event.payload?.dispatchId);
    if (dispatchId !== null && dispatchId === selectedDispatchId) {
      return { refetchIncidentId: null, refetchDispatchId: selectedDispatchId };
    }
  }
  return { refetchIncidentId: null, refetchDispatchId: null };
}

export function planOperationalReconciliation(
  input: ReconciliationInput,
  cursor: ReconciliationCursor,
): ReconciliationResult {
  if (input.trigger !== "event") {
    return {
      cursor,
      intent: {
        accepted: true,
        refreshSnapshot: true,
        refetchIncidentId: input.selectedIncidentId,
        refetchDispatchId: input.selectedDispatchId,
      },
    };
  }

  const event = input.event;
  if (!event) {
    return {
      cursor,
      intent: {
        accepted: false,
        refreshSnapshot: false,
        refetchIncidentId: null,
        refetchDispatchId: null,
      },
    };
  }

  const key = eventKey(event);
  const entityKey = eventEntityKey(event);
  const version = eventVersion(event);
  const priorVersion = cursor.entityVersions[entityKey];
  if (cursor.eventKeys.includes(key) || (priorVersion !== undefined && version <= priorVersion)) {
    return {
      cursor,
      intent: {
        accepted: false,
        refreshSnapshot: false,
        refetchIncidentId: null,
        refetchDispatchId: null,
      },
    };
  }

  const nextEventKeys = [...cursor.eventKeys, key].slice(-256);
  return {
    cursor: {
      eventKeys: nextEventKeys,
      entityVersions: { ...cursor.entityVersions, [entityKey]: version },
    },
    intent: {
      accepted: true,
      refreshSnapshot: true,
      ...selectedDetailIds(event, input.selectedIncidentId, input.selectedDispatchId),
    },
  };
}
