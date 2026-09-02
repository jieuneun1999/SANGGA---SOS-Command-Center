"use client";

import { useEffect, useRef } from "react";
import { Map as MapLibreMap, NavigationControl } from "maplibre-gl";

import { getMapConfig } from "@/lib/map-config";

import styles from "./map-view.module.css";

export default function MapView() {
  const mapContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mapContainer = mapContainerRef.current;

    if (!mapContainer) {
      return;
    }

    const map = new MapLibreMap({
      container: mapContainer,
      ...getMapConfig(process.env.NEXT_PUBLIC_MAP_STYLE_URL),
    });

    map.addControl(new NavigationControl(), "top-right");

    return () => map.remove();
  }, []);

  return (
    <div
      ref={mapContainerRef}
      className={styles.map}
      role="application"
      aria-label="Interactive Quezon City map"
    />
  );
}
