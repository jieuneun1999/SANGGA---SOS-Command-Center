"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ArrowRight, Eye, EyeSlash, LockKey, User, X } from "@phosphor-icons/react";

import { animateBrandAtmosphere, animateBrandIntroduction, BRAND_INTRO_DELAY_MS, decodeBrand } from "../lib/brand-introduction";
import { SanggaBrand } from "./sangga-brand";
import { useOperations } from "./operations-provider";
import styles from "./operator-login.module.css";
import atmosphereStyles from "./brand-atmosphere.module.css";

export function OperatorLoginDialog({ landing = false }: { landing?: boolean }) {
  const { loginOpen } = useOperations();
  const introSeenRef = useRef(false);
  return landing || loginOpen ? <OperatorLoginExperience introSeenRef={introSeenRef} landing={landing} /> : null;
}

function OperatorLoginExperience({ introSeenRef, landing }: { introSeenRef: RefObject<boolean>; landing: boolean }) {
  const { operatorSession, loginUsername, loginPassword, loginError, loginBusy,
    setLoginUsername, setLoginPassword, submitLogin, closeLogin } = useOperations();
  const dialogRef = useRef<HTMLDivElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const skipIntroRef = useRef<() => void>(() => undefined);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);

  useEffect(() => {
    const background = dialogRef.current?.parentElement;
    const update = () => { if (background) background.dataset.paused = String(motionPaused || document.hidden); };
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [motionPaused]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const logo = logoRef.current;
    const content = contentRef.current;
    const panel = panelRef.current;
    if (!dialog || !logo || !content || !panel) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const siblings = Array.from(dialog.parentElement?.parentElement?.children ?? [])
      .filter((element): element is HTMLElement => element instanceof HTMLElement && element !== dialog.parentElement)
      .map(element => ({ element, inert: element.inert }));
    siblings.forEach(({ element }) => { element.inert = true; });
    let phase: "intro" | "settled" = "settled";
    let disposed = false;
    let animations: Animation[] = [];
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const settle = (focus = true) => {
      phase = "settled";
      dialog.dataset.phase = phase;
      animations.forEach(animation => animation.cancel());
      animations = [];
      content.inert = false;
      panel.inert = false;
      if (focus && !disposed && (!dialog.contains(document.activeElement) || document.activeElement === dialog)) {
        usernameRef.current?.focus({ preventScroll: true });
      }
    };
    const introduced = introSeenRef.current || document.documentElement.dataset.sanggaIntroduced === "true";
    document.documentElement.dataset.sanggaIntroduced = "true";
    if (!operatorSession && !introduced && !motion.matches && window.innerWidth > 900) {
      phase = "intro";
      introSeenRef.current = true;
      dialog.dataset.phase = phase;
      dialog.focus({ preventScroll: true });
      content.inert = true;
      panel.inert = true;
      const bounds = logo.getBoundingClientRect();
      const identity = animateBrandIntroduction(logo, bounds, Math.min(window.innerWidth * .52, 820));
      const reveal = (element: HTMLElement, delay: number) => element.animate([
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "none" },
      ], { duration: 480, delay, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" });
      const background = dialog.parentElement!;
      const divider = logo.parentElement!.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 500, delay: BRAND_INTRO_DELAY_MS + 2400, fill: "both", pseudoElement: "::after", easing: "cubic-bezier(.16,1,.3,1)",
      });
      animations = [...identity, animateBrandAtmosphere(background), divider, reveal(content, BRAND_INTRO_DELAY_MS + 2400), reveal(panel, BRAND_INTRO_DELAY_MS + 2500)];
      animations.forEach(animation => animation.pause());
      const sequence = animations;
      void decodeBrand(logo).then(() => {
        if (disposed || phase !== "intro") return;
        sequence.forEach(animation => animation.play());
        return Promise.all(sequence.map(animation => animation.finished)).then(() => settle());
      }).catch(() => undefined);
    } else {
      settle();
    }
    const skipIntro = () => { if (phase === "intro") settle(); };
    skipIntroRef.current = skipIntro;
    const handlePointer = () => { if (phase === "intro") settle(); };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); if (landing) settle(); else closeLogin(); return; }
      if (phase === "intro" && (event.key === "Enter" || event.key === "Tab")) {
        event.preventDefault(); settle(); return;
      }
      if (event.key !== "Tab") return;
      if (landing) return;
      const elements = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      ) ?? []);
      const first = elements.at(0), last = elements.at(-1);
      if (!dialog.contains(document.activeElement)) { event.preventDefault(); first?.focus(); }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", handleKeyDown);
    dialog.addEventListener("pointerdown", handlePointer, true);
    window.addEventListener("resize", skipIntro);
    motion.addEventListener("change", skipIntro);
    return () => {
      disposed = true;
      settle(false);
      document.body.style.overflow = overflow;
      siblings.forEach(({ element, inert }) => { element.inert = inert; });
      document.removeEventListener("keydown", handleKeyDown);
      dialog.removeEventListener("pointerdown", handlePointer, true);
      skipIntroRef.current = () => undefined;
      window.removeEventListener("resize", skipIntro);
      motion.removeEventListener("change", skipIntro);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [closeLogin, introSeenRef, landing, operatorSession]);

  return (
    <div className={`${styles.backdrop} ${atmosphereStyles.atmosphere}`} data-testid="operator-login-background">
      <div ref={dialogRef} className={styles.dialog} role={landing ? "main" : "dialog"} aria-modal={landing ? undefined : true}
        data-testid="operator-login" data-presentation={landing ? "landing" : "dialog"}
        aria-labelledby="operator-login-title" aria-describedby="operator-login-hint" tabIndex={-1}>
        <section className={styles.brand} aria-label="SANGGA Command Center">
          <SanggaBrand ref={logoRef} className={styles.logo} />
          <div ref={contentRef} className={styles.brandContent} data-brand-copy>
            <h1>Emergency operations, <span>connected.</span></h1>
            <p className={styles.description}>Review emergency reports and coordinate authorized response operations.</p>
            <div className={styles.statement}>
              <p lang="fil">Kasangga sa oras ng saklolo.</p>
            </div>
          </div>
        </section>
        <section ref={panelRef} className={styles.panel}>
          <h2 id="operator-login-title">Operator Sign In</h2>
          <p className={styles.hint} id="operator-login-hint">Use your assigned SANGGA operator credentials.</p>
          <form className={styles.form} onSubmit={submitLogin} aria-busy={loginBusy}>
            <div className={styles.field}><label htmlFor="operator-username">Operator Username</label>
              <div className={styles.inputWrap}><User size={28} aria-hidden="true" />
                <input ref={usernameRef} id="operator-username" autoComplete="username" name="username" placeholder="Enter your assigned username"
                  value={loginUsername} onChange={event => setLoginUsername(event.target.value)} required disabled={loginBusy} />
              </div>
            </div>
            <div className={styles.field}><label htmlFor="operator-password">Password</label>
              <div className={styles.inputWrap}><LockKey size={28} aria-hidden="true" />
                <input id="operator-password" autoComplete="current-password" name="password" placeholder="Enter your password"
                  type={passwordVisible ? "text" : "password"} value={loginPassword}
                  onChange={event => setLoginPassword(event.target.value)} required disabled={loginBusy} />
                <button className={styles.visibility} type="button" aria-label={passwordVisible ? "Hide password" : "Show password"}
                  aria-pressed={passwordVisible} onClick={() => setPasswordVisible(!passwordVisible)}>
                  {passwordVisible ? <EyeSlash size={28} aria-hidden="true" /> : <Eye size={28} aria-hidden="true" />}
                </button>
              </div>
            </div>
            {loginError && <p className={styles.error} role="alert">{loginError}</p>}
            <button className={styles.submit} type="submit" disabled={loginBusy}>
              {loginBusy ? "Signing in…" : "Sign In"}<ArrowRight size={28} aria-hidden="true" />
            </button>
          </form>
          <div className={styles.accessNote}><LockKey size={30} weight="fill" aria-hidden="true" />
            <div><p>Authorized operators only.</p><p>Contact your system administrator for account access.</p></div>
          </div>
        </section>
        <button className={styles.introSkip} type="button" onClick={() => skipIntroRef.current()}>Skip introduction</button>
        <button className={styles.motionControl} type="button" aria-pressed={motionPaused}
          onClick={() => setMotionPaused(!motionPaused)}>{motionPaused ? "Resume background motion" : "Pause background motion"}</button>
        {!landing && <button className={styles.close} type="button" aria-label="Close operator sign-in" onClick={closeLogin}><X size={22} aria-hidden="true" /></button>}
      </div>
    </div>
  );
}
