// The router and the tab bar share the same dynamic imports.
export const tabs = {
  "/leagues": () => import("@/pages/Leagues"),
  "/training": () => import("@/pages/TrainingHub"),
  "/stats": () => import("@/pages/Stats"),
  "/profile": () => import("@/pages/ProfilePage"),
};

export function preload(load: () => Promise<unknown>) {
  // A speculative request must never prevent navigation. The route handles errors on demand.
  void load().catch(() => undefined);
}
