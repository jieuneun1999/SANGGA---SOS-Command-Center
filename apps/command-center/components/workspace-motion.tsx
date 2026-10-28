"use client";

import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useLayoutEffect, useRef, type ComponentProps, type ReactNode } from "react";

const NavigationMotion = createContext<((href: string, replace?: boolean, scroll?: boolean) => boolean) | null>(null);

export function WorkspaceMotion({ children, chrome, className }: { children: ReactNode; chrome: ReactNode; className: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const mainRef = useRef<HTMLElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const fallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestRef = useRef(0);

  useLayoutEffect(() => {
    const element = mainRef.current;
    if (!element) return;
    requestRef.current++;
    if (fallbackRef.current) clearTimeout(fallbackRef.current);
    animationRef.current?.cancel();
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const invalidateRequest = () => { requestRef.current++; };
    const settle = () => {
      animationRef.current?.cancel();
      element.dataset.phase = "ready";
    };
    element.dataset.phase = "ready";
    if (!motion.matches && element.animate) {
      element.dataset.phase = "entering";
      const entrance = element.animate([{ opacity: .72 }, { opacity: 1 }], {
        duration: 220, easing: "cubic-bezier(.16,1,.3,1)",
      });
      animationRef.current = entrance;
      void entrance.finished.then(settle).catch(() => undefined);
    }
    motion.addEventListener("change", settle);
    return () => {
      invalidateRequest();
      animationRef.current?.cancel();
      if (fallbackRef.current) clearTimeout(fallbackRef.current);
      motion.removeEventListener("change", settle);
    };
  }, [pathname]);

  const navigate = useCallback((href: string, replace = false, scroll = true) => {
    const element = mainRef.current;
    if (href === pathname) {
      requestRef.current++;
      animationRef.current?.cancel();
      if (fallbackRef.current) clearTimeout(fallbackRef.current);
      if (element) element.dataset.phase = "ready";
      return false;
    }
    if (!element || !href.startsWith("/") || href.startsWith("//") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches || !element.animate) return false;
    const request = ++requestRef.current;
    if (fallbackRef.current) clearTimeout(fallbackRef.current);
    animationRef.current?.cancel();
    element.dataset.phase = "exiting";
    const exit = element.animate([{ opacity: 1 }, { opacity: .72 }], { duration: 120, easing: "ease-in", fill: "forwards" });
    animationRef.current = exit;
    const commit = () => {
      if (request !== requestRef.current) return;
      element.dataset.phase = "pending";
      if (replace) router.replace(href, { scroll });
      else router.push(href, { scroll });
      // A failed or suspended route must never leave the current workspace dimmed indefinitely.
      fallbackRef.current = setTimeout(() => { exit.cancel(); element.dataset.phase = "ready"; }, 1500);
    };
    void exit.finished.then(commit, commit);
    return true;
  }, [pathname, router]);

  return <NavigationMotion.Provider value={navigate}>
    {chrome}
    <main ref={mainRef} className={className} data-testid="workspace-content">{children}</main>
  </NavigationMotion.Provider>;
}

export function WorkspaceLink({ href, replace, scroll, ...props }: Omit<ComponentProps<typeof NextLink>, "onNavigate">) {
  const navigate = useContext(NavigationMotion);
  return <NextLink {...props} href={href} replace={replace} scroll={scroll} onNavigate={event => {
    if (typeof href === "string" && navigate?.(href, replace, scroll)) event.preventDefault();
  }} />;
}
