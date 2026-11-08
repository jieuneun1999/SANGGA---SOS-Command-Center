import styles from "./v4-tags.module.css";

/** SANGGA Command V4 status colours (docs/design/sangga-command-v4/README.md, New tokens). */
const STATUS_COLOURS: Record<string, string> = {
  OPEN: "#ff6a72",
  ACKNOWLEDGED: "#e9bd6c",
  IN_PROGRESS: "#5aa9ff",
  RESOLVED: "#55b896",
  CLOSED: "#8594a7",
  RECOMMENDED: "#e9bd6c",
  APPROVED: "#7ab8ff",
  EN_ROUTE: "#5aa9ff",
  ARRIVED: "#2ccbcd",
  ON_SCENE: "#2ccbcd",
  COMPLETED: "#55b896",
  CANCELLED: "#8594a7",
  RECEIVED: "#e9bd6c",
  VERIFIED: "#55b896",
  AVAILABLE: "#55b896",
  ACTIVE: "#55b896",
  ASSIGNED: "#5aa9ff",
  DEPLOYED: "#5aa9ff",
  MAINTENANCE: "#e9bd6c",
  INSPECTION: "#e9bd6c",
  UNAVAILABLE: "#ff6a72",
  OUT_OF_SERVICE: "#ff6a72",
};

const TONE_COLOURS: Record<string, string> = {
  success: "#55b896",
  info: "#5aa9ff",
  warning: "#e9bd6c",
  danger: "#ff6a72",
  muted: "#8594a7",
  neutral: "#b6c1d0",
};

const PRIORITY_LEVELS: Record<string, { level: number; colour: string }> = {
  LOW: { level: 1, colour: "#8594a7" },
  MEDIUM: { level: 2, colour: "#b6c1d0" },
  HIGH: { level: 3, colour: "#f2a33a" },
  CRITICAL: { level: 4, colour: "#ff4d5e" },
};

export function statusColour(code: string | null | undefined, tone?: string): string {
  const key = code?.toUpperCase() ?? "";
  return STATUS_COLOURS[key] ?? (tone ? TONE_COLOURS[tone] : undefined) ?? TONE_COLOURS.neutral;
}

/** Dot-and-text status. The text carries the state; colour is supplementary. */
export function StatusTag({ code, label, tone, kind = "status", className = "" }: {
  code: string | null | undefined; label: string; tone?: string; kind?: string; className?: string;
}) {
  return (
    <span className={`${styles.status} ${className}`} data-kind={kind} data-code={code?.toUpperCase()} style={{ color: statusColour(code, tone) }}>
      <span className={styles.dot} aria-hidden="true" />
      {label}
    </span>
  );
}

/** Four-bar priority glyph, deliberately unlike the status tag. */
export function PriorityGlyph({ code, label, className = "" }: { code: string | null | undefined; label: string; className?: string }) {
  const priority = PRIORITY_LEVELS[code?.toUpperCase() ?? ""];
  return (
    <span className={`${styles.priority} ${className}`} data-kind="priority" data-code={code?.toUpperCase()} style={{ color: priority?.colour ?? TONE_COLOURS.muted }}>
      <span className={styles.bars} aria-hidden="true">
        {[1, 2, 3, 4].map((bar) => <span key={bar} data-on={priority ? bar <= priority.level : false} />)}
      </span>
      {label}
    </span>
  );
}
