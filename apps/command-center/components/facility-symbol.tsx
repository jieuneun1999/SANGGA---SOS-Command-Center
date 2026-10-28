import { FACILITY_SYMBOLS, type FacilityKind } from "../lib/facility-symbols";
import styles from "./facility-symbol.module.css";

export function FacilitySymbol({ kind }: { kind: FacilityKind }) {
  const symbol = FACILITY_SYMBOLS[kind];
  return <span className={styles.symbol} data-facility-symbol={kind} style={{ color: symbol.color, backgroundColor: symbol.background }} aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      {symbol.paths.map(path => <path key={path} d={path} />)}
    </svg>
  </span>;
}

/** Only fixed local geometry is drawn; record names are assigned as DOM text. */
export function createFacilitySymbol(kind: FacilityKind): HTMLElement {
  const symbol = FACILITY_SYMBOLS[kind];
  const element = document.createElement("span");
  element.className = styles.symbol;
  element.dataset.facilitySymbol = kind;
  element.setAttribute("aria-hidden", "true");
  element.style.color = symbol.color;
  element.style.backgroundColor = symbol.background;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [name, value] of Object.entries({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.65", "stroke-linecap": "round", "stroke-linejoin": "round" })) svg.setAttribute(name, value);
  for (const geometry of symbol.paths) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", geometry); svg.append(path);
  }
  element.append(svg);
  return element;
}
