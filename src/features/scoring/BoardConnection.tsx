import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { setManualOverride, useBoardState } from "./useBoard";

// Keep the same socket across lazy route transitions without rerendering the app.
function Subscription() {
  useBoardState();
  return null;
}

export function BoardConnection() {
  const { pathname } = useLocation();
  useLayoutEffect(() => setManualOverride(false), [pathname]);
  return pathname === "/" || /^\/(training|dashboard|leagues?|profile|stats)(\/|$)/.test(
    pathname,
  ) ? (
    <Subscription />
  ) : null;
}
