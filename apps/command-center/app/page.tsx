import { MapLoader } from "@/components/map-loader";
import { COMMAND_CENTER_COPY } from "@/lib/command-center-copy";

import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{COMMAND_CENTER_COPY.eyebrow}</p>
          <h1 className={styles.title}>{COMMAND_CENTER_COPY.title}</h1>
          <p className={styles.description}>{COMMAND_CENTER_COPY.description}</p>
        </div>
        <p className={styles.status} role="status">
          {COMMAND_CENTER_COPY.status}
        </p>
      </header>

      <section className={styles.mapSection} aria-labelledby="map-heading">
        <div className={styles.mapHeader}>
          <div>
            <h2 className={styles.mapTitle} id="map-heading">
              Interactive Quezon City map
            </h2>
            <p className={styles.caption} id="map-caption">
              {COMMAND_CENTER_COPY.caption}
            </p>
          </div>
        </div>
        <div
          className={styles.mapFrame}
          aria-describedby="map-caption"
          aria-label="Map view"
        >
          <MapLoader />
        </div>
      </section>
    </main>
  );
}
