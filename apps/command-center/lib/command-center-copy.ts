export const COMMAND_CENTER_COPY = {
  appName: "ResQCity Quezon City Command Center",
  title: "ResQCity Quezon City Command Center",
  description:
    "A focused operations view for incoming SOS reports and response context.",
  boundary: "Quezon City operations · Oracle read model",
  mapTitle: "Quezon City operations map",
  queueTitle: "Live SOS queue",
  queueDescription: "Select a report to inspect its stored location and status.",
  status: "Realtime operations",
  loading: "Loading operations snapshot",
  connecting: "Connecting to realtime operations",
  connected: "Realtime connected",
  disconnected: "Realtime disconnected",
  error: "Operations data unavailable",
  empty: "No SOS reports in this snapshot",
  caption: "Exact report coordinates · response and facility overlays",
  acknowledge: "Acknowledge report",
  acknowledged: "Report acknowledged",
  selectReport: "Select a report to inspect details",
  retry: "Retry snapshot",
  all: "All reports",
  received: "Received",
  verified: "Verified",
  responders: "Response assets",
  evacuationCenters: "Evacuation sites",
  hospitals: "Hospitals",
  newAlert: "NEW",
  layers: "Map layers",
  localNote: "Oracle operations read model · exact report locations",
} as const;

/** Add invisible break opportunities without changing the displayed reference. */
export function wrapReportReference(reference: string): string {
  const normalized = reference.trim();
  if (!normalized) return "Reference not recorded";
  return normalized.replace(/([:/_.-])/g, "$1\u200b");
}
