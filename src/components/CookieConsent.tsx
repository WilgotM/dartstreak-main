import { isTV } from "@/tv";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  getAnalyticsConsent,
  initAnalytics,
  setAnalyticsConsent,
  trackPageView,
  type AnalyticsConsent,
} from "@/lib/analytics";

export default function CookieConsent() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(
    !getAnalyticsConsent() && !!import.meta.env.VITE_GA_MEASUREMENT_ID,
  );
  const [explicit, setExplicit] = useState(false);
  useEffect(() => {
    const show = () => {
      setOpen(true);
      setExplicit(true);
    };
    window.addEventListener("open-cookie-settings", show);
    return () => window.removeEventListener("open-cookie-settings", show);
  }, []);
  const choose = (consent: AnalyticsConsent) => {
    setAnalyticsConsent(consent);
    setOpen(false);
    setExplicit(false);
    if (consent === "accepted") {
      initAnalytics();
      trackPageView(pathname);
    }
  };
  if (!open || (pathname === "/privacy" && !explicit)) return null;
  return (
    <aside aria-label={t("cookie.title")} className="privacy-choice">
      {isTV && <h2>{t("cookie.title")}</h2>}
      <p>
        {t("cookie.description")}{" "}
        <Link to="/privacy" onClick={() => setExplicit(false)}>
          {t("cookie.privacyLink")}
        </Link>
      </p>
      <div>
        <button onClick={() => choose("rejected")}>
          {t("cookie.rejectButton")}
        </button>
        <button onClick={() => choose("accepted")}>
          {t("cookie.acceptButton")}
        </button>
      </div>
    </aside>
  );
}
