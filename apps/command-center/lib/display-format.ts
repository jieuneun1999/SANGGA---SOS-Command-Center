const LABEL_OVERRIDES: Record<string, string> = {
  INDETERMINATE: "Undetermined",
  NO_MATCHING_ALERT: "No matching alert",
  OUT_OF_SERVICE: "Out of service",
  OFF_DUTY: "Off duty",
  ON_SCENE: "On scene",
  EN_ROUTE: "En route",
  SEARCH_RESCUE: "Search and rescue",
  EVACUATION_CENTER: "Evacuation center",
  AVAILABLE_WITH_LIMITATIONS: "Available with limitations",
  NOT_QUEUED: "Not queued",
};

export function humanizeCode(value: string | null | undefined, empty = "Not available"): string {
  const code = value?.trim();
  if (!code) return empty;
  const upper = code.toUpperCase();
  if (LABEL_OVERRIDES[upper]) return LABEL_OVERRIDES[upper];
  if (!/^[A-Z0-9_]+$/.test(upper) || code !== upper) return code;
  const words = upper.toLowerCase().replace(/_/g, " ");
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

const MANILA_DATE_TIME = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatManilaDateTime(value: string | null | undefined, empty = "Not recorded"): string {
  if (!value) return empty;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? MANILA_DATE_TIME.format(parsed) : empty;
}

export function formatQuantity(value: number | null | undefined, unit?: string | null): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "Not reported";
  const formatted = Number.isInteger(value) ? String(value) : value.toFixed(2);
  return unit ? `${formatted} ${unit.toLowerCase()}` : formatted;
}
