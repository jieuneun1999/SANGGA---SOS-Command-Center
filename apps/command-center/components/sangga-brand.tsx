import type { Ref } from "react";
import styles from "./sangga-brand.module.css";

export function SanggaBrand({ ref, className }: { ref?: Ref<HTMLDivElement>; className?: string }) {
  return <div ref={ref} className={`${styles.lockup} ${className ?? ""}`} role="img"
    aria-label="SANGGA Command Center" data-brand-lockup>
    {/* Local vector parts keep the settled identity and introduction identical. */}
    {/* eslint-disable @next/next/no-img-element */}
    <img className={styles.symbol} data-brand-symbol src="/brand/sangga-mark.svg" width="166" height="180" alt="" aria-hidden="true" />
    <div className={styles.wordmark} data-brand-wordmark aria-hidden="true">
      <img data-brand-name src="/brand/sangga-wordmark.svg" width="576" height="180" alt="" />
      <span className={styles.revealLine} data-brand-line>
        <span className={styles.lineFill} data-brand-line-fill />
        <span className={styles.lineSweep} data-brand-line-sweep />
      </span>
      <span className={styles.descriptor} data-brand-descriptor>Command <strong>Center</strong></span>
    </div>
    {/* eslint-enable @next/next/no-img-element */}
  </div>;
}
