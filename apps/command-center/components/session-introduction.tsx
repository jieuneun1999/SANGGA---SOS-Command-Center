"use client";

import { useLayoutEffect, useRef } from "react";
import { animateBrandAtmosphere, animateBrandIntroduction, BRAND_INTRO_DELAY_MS, decodeBrand } from "../lib/brand-introduction";
import { SanggaBrand } from "./sangga-brand";
import styles from "./command-shell.module.css";
import atmosphereStyles from "./brand-atmosphere.module.css";

export function SessionIntroduction() {
  const overlayRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    const logo = logoRef.current;
    const headerLogo = document.querySelector<HTMLDivElement>('[data-testid="top-status-bar"] [data-brand-lockup]');
    if (!overlay || !logo || !headerLogo) return;
    if (document.documentElement.dataset.sanggaIntroduced === "true") { overlay.hidden = true; return; }
    document.documentElement.dataset.sanggaIntroduced = "true";
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const siblings = Array.from(overlay.parentElement?.children ?? [])
      .filter((item): item is HTMLElement => item instanceof HTMLElement && item !== overlay)
      .map(element => ({ element, inert: element.inert }));
    const previousFocus = document.activeElement;
    let disposed = false;
    let animations: Animation[] = [];
    const settle = () => {
      animations.forEach(animation => animation.cancel());
      overlay.hidden = true;
      siblings.forEach(({ element, inert }) => { element.inert = inert; });
      if (document.activeElement === overlay && previousFocus instanceof HTMLElement) previousFocus.focus();
    };
    if (motion.matches || innerWidth <= 900) { settle(); return; }
    overlay.hidden = false;
    siblings.forEach(({ element }) => { element.inert = true; });
    overlay.focus({ preventScroll: true });
    const move = animateBrandIntroduction(logo, headerLogo.getBoundingClientRect(), Math.min(innerWidth * .52, 820));
    const reveal = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: BRAND_INTRO_DELAY_MS + 2720, fill: "both" });
    animations = [...move, animateBrandAtmosphere(overlay), reveal];
    animations.forEach(animation => animation.pause());
    void decodeBrand(logo).then(() => {
      if (disposed) return;
      animations.forEach(animation => animation.play());
      return Promise.all(animations.map(animation => animation.finished)).then(settle);
    }).catch(() => undefined);
    const key = (event: KeyboardEvent) => {
      if (overlay.hidden) return;
      if (["Escape", "Enter", "Tab"].includes(event.key)) { event.preventDefault(); settle(); }
    };
    overlay.addEventListener("pointerdown", settle);
    document.addEventListener("keydown", key);
    const visibility = () => { overlay.dataset.paused = String(document.hidden); };
    visibility();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("resize", settle);
    motion.addEventListener("change", settle);
    return () => {
      disposed = true;
      settle();
      overlay.removeEventListener("pointerdown", settle);
      document.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("resize", settle);
      motion.removeEventListener("change", settle);
    };
  }, []);

  return <div ref={overlayRef} className={`${styles.sessionIntroduction} ${atmosphereStyles.atmosphere}`} data-testid="session-introduction" tabIndex={-1}
    role="region" aria-label="SANGGA introduction. Press Enter to skip.">
    <SanggaBrand ref={logoRef} />
    <button type="button">Skip introduction</button>
  </div>;
}
