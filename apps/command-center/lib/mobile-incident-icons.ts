export const MOBILE_INCIDENT_ICONS = {
  MEDICAL: { label: "Medical Emergency", glyph: "heart-pulse", accent: "#FF4D5E" },
  FIRE: { label: "Fire & Smoke", glyph: "fire", accent: "#FF7A45" },
  POLICE: { label: "Police / Crime", glyph: "shield-check-outline", accent: "#3DA5FF" },
  TRAFFIC: { label: "Traffic Accident", glyph: "car-outline", accent: "#F6B240" },
  NATURAL_DISASTER: { label: "Natural Disaster", glyph: "waves", accent: "#2CCBCD" },
  HAZARD: { label: "Hazard / Utility", glyph: "alert-outline", accent: "#9B7BFF" },
  UTILITY_OUTAGE: { label: "Utility Outage", glyph: "flash-outline", accent: "#36C2EA" },
  OTHER: { label: "Other Emergency", glyph: "dots-horizontal", accent: "#A9B8C8" },
};
export function mobileIncidentIcon(type: string) {
  const key = type.toUpperCase();
  if (key === "FLOOD") return MOBILE_INCIDENT_ICONS.NATURAL_DISASTER;
  if (key === "TRAPPED") return MOBILE_INCIDENT_ICONS.HAZARD;
  return Object.hasOwn(MOBILE_INCIDENT_ICONS, key)
    ? MOBILE_INCIDENT_ICONS[key as keyof typeof MOBILE_INCIDENT_ICONS]
    : MOBILE_INCIDENT_ICONS.OTHER;
}
