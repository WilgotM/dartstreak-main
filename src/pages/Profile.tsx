import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { StatsDisplay } from "@/components/StatsDisplay";
import PlayerIdentity from "@/features/profile/PlayerIdentity";

export default function MemberProfile({ id }: { id: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const member = useQuery({
    queryKey: ["member-profile", user?.id, id],
    enabled: Boolean(user && id),
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name, country_code, created_at")
        .eq("id", id)
        .abortSignal(signal)
        .maybeSingle();
      if (error?.code === "22P02") return null;
      if (error) throw error;
      return data;
    },
    staleTime: 120_000,
    retry: 1,
  });

  return (
    <div className="account-member">
      <button
        type="button"
        className="text-action account-back"
        onClick={() =>
          location.key === "default"
            ? navigate("/leagues", { replace: true })
            : navigate(-1)
        }
      >
        <ArrowLeft size={18} aria-hidden />
        {t("common.back")}
      </button>
      {member.isLoading && (
        <div
          role="status"
          aria-label={t("common.loading")}
          className="account-placeholder"
        />
      )}
      {member.isError && (
        <div role="alert">
          <p>{t("account.loadError")}</p>
          <button
            type="button"
            className="text-action"
            onClick={() => void member.refetch()}
          >
            {t("account.retry")}
          </button>
        </div>
      )}
      {member.isSuccess && !member.data && (
        <h1 className="page-title">{t("profile.notFound")}</h1>
      )}
      {member.data && (
        <>
          <PlayerIdentity player={member.data} />
          <StatsDisplay userId={id} member />
        </>
      )}
    </div>
  );
}
