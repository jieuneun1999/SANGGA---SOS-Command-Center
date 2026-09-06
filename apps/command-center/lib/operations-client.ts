import { io, type Socket } from "socket.io-client";

import type { OperationsEvent } from "./operations-state";
import type { OperationsSnapshot } from "./operations-types";

export type OperationsConnectionState =
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export class OperationsClientError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "OperationsClientError";
    this.status = status;
  }
}

export type OperationsClient = {
  baseUrl: string;
  fetchSnapshot(signal?: AbortSignal): Promise<OperationsSnapshot>;
  acknowledge(sosReportId: string | number): Promise<unknown>;
  subscribe(
    onEvent: (event: OperationsEvent) => void,
    onConnection: (state: OperationsConnectionState) => void,
  ): () => void;
};

function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  return (configured || "http://localhost:3000").replace(/\/+$/, "");
}

async function readResponse(response: Response): Promise<unknown> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // A safe generic error below is preferable to exposing a proxy or driver
    // response when the API did not return JSON.
  }
  if (!response.ok) {
    throw new OperationsClientError(
      response.status >= 500
        ? "The operations service is unavailable."
        : "The operations request was not accepted.",
      response.status,
    );
  }
  return body;
}

function positiveId(value: string | number): string {
  const normalized = String(value);
  if (!/^[1-9]\d*$/.test(normalized)) {
    throw new OperationsClientError("Select a valid SOS report first.", 400);
  }
  return normalized;
}

export function createOperationsClient(): OperationsClient {
  const baseUrl = getApiBaseUrl();

  return {
    baseUrl,
    async fetchSnapshot(signal) {
      let response: Response;
      try {
        response = await fetch(`${baseUrl}/api/operations/snapshot`, {
          method: "GET",
          headers: { Accept: "application/json" },
          signal,
        });
      } catch {
        throw new OperationsClientError(
          "The operations service could not be reached.",
        );
      }
      return (await readResponse(response)) as OperationsSnapshot;
    },
    async acknowledge(sosReportId) {
      const id = positiveId(sosReportId);
      let response: Response;
      try {
        response = await fetch(`${baseUrl}/api/sos/${id}/acknowledge`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: "{}",
        });
      } catch {
        throw new OperationsClientError(
          "The operations service could not be reached.",
        );
      }
      return readResponse(response);
    },
    subscribe(onEvent, onConnection) {
      let socket: Socket | null = null;
      let closed = false;
      const handleCreated = (payload: unknown) => {
        if (!closed) onEvent({ type: "sos.created", payload });
      };
      const handleUpdated = (payload: unknown) => {
        if (!closed) onEvent({ type: "sos.updated", payload });
      };
      const handleConnect = () => onConnection("connected");
      const handleDisconnect = () => onConnection("disconnected");
      const handleConnectError = () => onConnection("error");

      onConnection("connecting");
      socket = io(baseUrl, {
        transports: ["websocket"],
        autoConnect: true,
      });
      socket.on("sos.created", handleCreated);
      socket.on("sos.updated", handleUpdated);
      socket.on("connect", handleConnect);
      socket.on("disconnect", handleDisconnect);
      socket.on("connect_error", handleConnectError);

      return () => {
        closed = true;
        socket?.off("sos.created", handleCreated);
        socket?.off("sos.updated", handleUpdated);
        socket?.off("connect", handleConnect);
        socket?.off("disconnect", handleDisconnect);
        socket?.off("connect_error", handleConnectError);
        socket?.disconnect();
        socket = null;
      };
    },
  };
}
