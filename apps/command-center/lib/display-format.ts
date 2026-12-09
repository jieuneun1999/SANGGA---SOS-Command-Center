const LABEL_OVERRIDES: Record<string, string> = {
  NATIONAL_GOVT: "National government",
  QC_LGU: "Quezon City LGU",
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

const GENERATED_REFERENCE = /\b([A-Z]{2,4})-([0-9A-F]{6})[0-9A-F]{20}([0-9A-F]{6})\b/g;

/** Shortens Oracle-generated 32-hex references (SOS-, INC-, DSP-) inside any text; readable codes are untouched. */
export function compactReferences(value: string | null | undefined): string {
  return (value ?? "").replace(GENERATED_REFERENCE, "$1-$2…$3");
}

export function formatDistance(meters: number | null | undefined): string {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) return "distance unknown";
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

const EMERGENCY_TYPE_LABELS: Record<string, string> = {
  MEDICAL: "Medical Emergency",
  FIRE: "Fire",
  FLOOD: "Flood",
  TRAPPED: "Trapped",
  SUPPLIES: "Supplies",
  OTHER: "Other Emergency",
};

/** One operator-facing name per SOS emergency type, shared by every Command Center page. */
export function emergencyTypeLabel(type: string): string {
  return EMERGENCY_TYPE_LABELS[type.toUpperCase()] ?? humanizeCode(type);
}
