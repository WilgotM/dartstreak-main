import { lazy, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/AppLayout";
import Pending from "@/components/Pending";

import { toast } from "sonner";

const CountrySelect = lazy(() => import("@/components/CountrySelect"));

export default function ProfileCompletionGuard({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const {
    loading,
    user,
    profile,
    createProfile,
    signOut,
    refreshProfile,
    profileError,
    isPasswordRecovery,
  } = useAuth();
  const { t } = useTranslation();
  const [country, setCountry] = useState("");
  const [saving, setSaving] = useState(false);
  const location = useLocation();

  if (loading) return <Pending />;
  if (!user || isPasswordRecovery)
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  if (profile?.country_code && profile.country_timezone) return <Outlet />;

  const save = async () => {
    setSaving(true);
    try {
      if (profileError || !profile) await refreshProfile();
      else {
        const { error } = await createProfile(profile.display_name, country);
        if (error) throw error;
      }
    } catch {
      toast.error(t("profile.updateError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {!embedded && <Header guest />}
      <section className="narrow-page">
        <h1 className="page-title">
          {profileError
            ? t("titan.loadError")
            : t("profile.completeProfileTitle")}
        </h1>
        {!profileError && (
          <>
            <p className="subtle">{t("profile.completeProfileDesc")}</p>
            <div className="field">
              <label htmlFor="complete-country">{t("profile.country")}</label>
              <CountrySelect
                id="complete-country"
                value={country}
                onChange={setCountry}
              />
            </div>
          </>
        )}
        <button
          className="pill"
          onClick={save}
          disabled={saving || (!profileError && !country)}
        >
          {saving
            ? t("common.loading")
            : profileError
              ? t("titan.retry")
              : t("common.save")}
        </button>
        <button
          onClick={() =>
            void signOut().catch(() => toast.error(t("titan.loadError")))
          }
        >
          {t("auth.logout")}
        </button>
      </section>
    </>
  );
}
