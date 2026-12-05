import React, { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import Lenis from "lenis";

const MARKETING_SMOOTH_SCROLL_PATHS = new Set(["/", "/support", "/contact"]);

/**
 * Integrates Lenis smooth scrolling cleanly on public marketing pages.
 * - Workspace routes use crisp native scrolling for tables, drawers, and modals.
 * - Automatically bypassed when `prefers-reduced-motion: reduce` is enabled.
 * - Cleans up RAF & Lenis instance on unmount or route change.
 * - Resets scroll position cleanly on top-level route transitions.
 */
export const SmoothScrollProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { pathname } = useLocation();
  const lenisRef = useRef<Lenis | null>(null);
  const shouldUseLenis = MARKETING_SMOOTH_SCROLL_PATHS.has(pathname);

  useEffect(() => {
    if (typeof window === "undefined" || !shouldUseLenis) return;

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mediaQuery.matches) return;

    const lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.2,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    const handleMotionChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        window.cancelAnimationFrame(rafId);
        lenis.destroy();
        lenisRef.current = null;
      }
    };

    mediaQuery.addEventListener("change", handleMotionChange);

    return () => {
      mediaQuery.removeEventListener("change", handleMotionChange);
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [shouldUseLenis]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
  }, [pathname]);

  return <>{children}</>;
};
