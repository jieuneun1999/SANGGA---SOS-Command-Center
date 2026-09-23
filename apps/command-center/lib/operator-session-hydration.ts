import type { OperatorSession } from "./operational-types";

export function getInitialOperatorSession(): OperatorSession | null {
  return null;
}

export function restoreOperatorSession(
  currentSession: OperatorSession | null,
  storedSession: OperatorSession | null,
): OperatorSession | null {
  return currentSession ?? storedSession;
}
