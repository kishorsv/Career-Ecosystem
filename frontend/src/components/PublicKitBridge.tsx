"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function PublicKitBridge() {
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;

    const mountPublicKit = async () => {
      try {
        // Load & initialize system.js safely once AFTER React hydration completes
        const win = window as unknown as { __ceSystemBound?: boolean };
        // @ts-expect-error runtime kit module served from /assets
        const sys = await import(/* webpackIgnore: true */ "/assets/system.js");
        if (!cancelled && !win.__ceSystemBound) {
          win.__ceSystemBound = true;
          sys.default?.init?.();
        }
      } catch {
        // ignore if unavailable
      }

      try {
        // Load motion.js & layout.js after hydration so DOM masks never collide with SSR hydration
        await import(
          // @ts-expect-error runtime kit module served from /assets
          /* webpackIgnore: true */ "/assets/motion/motion.js"
        );
        await import(
          // @ts-expect-error runtime kit module served from /assets
          /* webpackIgnore: true */ "/assets/layout/layout.js"
        );
      } catch {
        // ignore
      }

      try {
        const unmountedDiagrams = [
          ...document.querySelectorAll("[data-diagram]"),
        ].filter((el) => !el.querySelector(".dg-svg"));
        if (unmountedDiagrams.length > 0) {
          // @ts-expect-error runtime kit module served from /assets
          const dgMod = await import(/* webpackIgnore: true */ "/assets/diagrams/diagram.js");
          if (!cancelled) {
            await dgMod.default?.auto?.(document);
          }
        }
      } catch {
        // ignore
      }

      try {
        const unmountedMoments = [
          ...document.querySelectorAll("[data-moment]"),
        ].filter(
          (el) => !(el as unknown as { __momentP?: Promise<unknown> }).__momentP
        );
        if (unmountedMoments.length > 0) {
          // @ts-expect-error runtime kit module served from /assets
          const moMod = await import(/* webpackIgnore: true */ "/assets/moments/moments.js");
          if (!cancelled) {
            if (moMod.mount) {
              await Promise.all(unmountedMoments.map((el) => moMod.mount(el)));
            } else if (moMod.mountAll) {
              await moMod.mountAll(document);
            }
          }
        }
      } catch {
        // ignore
      }
    };

    const timer = setTimeout(mountPublicKit, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pathname]);

  return null;
}
