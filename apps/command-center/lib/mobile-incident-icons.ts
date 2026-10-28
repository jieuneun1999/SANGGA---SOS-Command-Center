export const MOBILE_INCIDENT_ICONS = {
  MEDICAL: { label: "Medical Emergency", glyph: "heart-pulse", accent: "#FF3544" },
  FIRE: { label: "Fire & Smoke", glyph: "fire", accent: "#FF3B42" },
  POLICE: { label: "Police / Crime", glyph: "shield-star", accent: "#159BFF" },
  TRAFFIC: { label: "Traffic Accident", glyph: "car", accent: "#F6B240" },
  NATURAL_DISASTER: { label: "Natural Disaster", glyph: "tsunami", accent: "#25C6C8" },
  HAZARD: { label: "Hazard / Utility", glyph: "alert", accent: "#8358E8" },
  UTILITY_OUTAGE: { label: "Utility Outage", glyph: "flash", accent: "#2CB8E1" },
  OTHER: { label: "Other Emergency", glyph: "dots-horizontal", accent: "#9EB1C1" },
};

export function mobileIncidentIcon(type: string) {
  const key = type.toUpperCase();
  if (key === "FLOOD") return MOBILE_INCIDENT_ICONS.NATURAL_DISASTER;
  if (key === "TRAPPED") return MOBILE_INCIDENT_ICONS.HAZARD;
  return Object.hasOwn(MOBILE_INCIDENT_ICONS, key)
    ? MOBILE_INCIDENT_ICONS[key as keyof typeof MOBILE_INCIDENT_ICONS]
    : MOBILE_INCIDENT_ICONS.OTHER;
}
