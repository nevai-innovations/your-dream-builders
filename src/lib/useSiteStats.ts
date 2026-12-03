import { useEffect, useState } from "react";
import { BUSINESS, yearsExperience } from "../data/business";

export interface SiteStats {
  projectsCompleted: number;
  yearsExperience: number;
}

// Built-in defaults: the questionnaire figure, and years counted from 2019.
const DEFAULTS: SiteStats = { projectsCompleted: BUSINESS.projectsCompleted, yearsExperience };

/**
 * The stats numbers, editable from the /update page. Starts with the built-in
 * defaults, swaps in any values saved from the admin portal, and re-checks when
 * the visitor returns to the tab.
 */
export function useSiteStats(): SiteStats {
  const [stats, setStats] = useState<SiteStats>(DEFAULTS);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/settings", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((data: { stats?: Partial<Record<keyof SiteStats, number | null>> }) => {
          if (cancelled) return;
          const next = {
            projectsCompleted: data.stats?.projectsCompleted ?? DEFAULTS.projectsCompleted,
            yearsExperience: data.stats?.yearsExperience ?? DEFAULTS.yearsExperience,
          };
          setStats((prev) =>
            prev.projectsCompleted === next.projectsCompleted && prev.yearsExperience === next.yearsExperience
              ? prev
              : next,
          );
        })
        .catch(() => {
          // API unavailable (e.g. plain `vite dev`) -- keep the defaults
        });
    };
    load();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  return stats;
}
