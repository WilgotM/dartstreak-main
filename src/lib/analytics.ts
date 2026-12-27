import { local } from "@/lib/preferences";
declare global {
  interface Window {
    dataLayer: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA_MEASUREMENT_ID = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim();
const ANALYTICS_CONSENT_KEY = "dartstreak_analytics_consent_v1";

let isInitialized = false;

const isBrowser = () =>
  typeof window !== "undefined" && typeof document !== "undefined";

export type AnalyticsConsent = "accepted" | "rejected";

export const getAnalyticsConsent = (): AnalyticsConsent | null => {
  if (!isBrowser()) return null;

  const rawConsent = local.get(ANALYTICS_CONSENT_KEY);
  if (rawConsent === "accepted" || rawConsent === "rejected") {
    return rawConsent;
  }

  return null;
};

export const setAnalyticsConsent = (consent: AnalyticsConsent) => {
  if (!isBrowser()) return;
  local.set(ANALYTICS_CONSENT_KEY, consent);
  Reflect.set(
    window,
    "ga-disable-" + GA_MEASUREMENT_ID,
    consent !== "accepted",
  );
};

export const hasAnalyticsConsent = () => getAnalyticsConsent() === "accepted";

const loadGoogleTagScript = (measurementId: string) => {
  const scriptSrc = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;

  if (document.querySelector(`script[src="${scriptSrc}"]`)) {
    return;
  }

  const script = document.createElement("script");
  script.async = true;
  script.src = scriptSrc;
  document.head.appendChild(script);
};

export const initAnalytics = () => {
  if (
    !isBrowser() ||
    !GA_MEASUREMENT_ID ||
    isInitialized ||
    !hasAnalyticsConsent()
  ) {
    return;
  }

  loadGoogleTagScript(GA_MEASUREMENT_ID);

  window.dataLayer = window.dataLayer || [];

  if (!window.gtag) {
    window.gtag = (...args: unknown[]) => {
      window.dataLayer.push(args);
    };
  }

  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID, {
    send_page_view: false,
    anonymize_ip: true,
    page_location: window.location.origin + "/",
    page_referrer: "",
  });

  isInitialized = true;
};

export const trackPageView = (path: string) => {
  if (
    !isBrowser() ||
    !GA_MEASUREMENT_ID ||
    !window.gtag ||
    !hasAnalyticsConsent()
  ) {
    return;
  }

  const safePath = path.replace(
    /\/(league|profile|join|restart)\/[^/]+/g,
    "/$1/:id",
  );
  window.gtag("event", "page_view", {
    page_path: safePath,
    page_location: window.location.origin + safePath,
    page_title: document.title,
  });
};
