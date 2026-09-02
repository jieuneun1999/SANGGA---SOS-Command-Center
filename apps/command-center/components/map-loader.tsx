"use client";

import dynamic from "next/dynamic";

import styles from "./map-view.module.css";

const MapView = dynamic(() => import("./map-view"), {
  ssr: false,
  loading: () => (
    <div className={styles.loading} role="status" aria-live="polite">
      Loading interactive Quezon City map…
    </div>
  ),
});

export function MapLoader() {
  return <MapView />;
}
