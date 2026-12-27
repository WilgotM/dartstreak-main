import { useState, type FormEvent } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { parseInvite } from "@/features/leagues/model";
import "@/styles/leagues.css";

export default function JoinLeague() {
  const { code } = useParams();
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const join = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const invite = parseInvite(
      String(new FormData(e.currentTarget).get("code")),
    );
    if (!invite) return toast.error(t("dashboard.enterInviteCode"));
    setBusy(true);
    try {
      const { data: league, error } = await supabase
        .from("leagues")
        .select("id,name")
        .ilike("invite_code", invite)
        .eq("is_system", false)
        .maybeSingle();
      if (error) throw error;
      if (!league) return toast.error(t("dashboard.couldNotFindLeague"));
      const { error: joinError } = await supabase
        .from("league_members")
        .insert({ user_id: user!.id, league_id: league.id });
      if (joinError && joinError.code !== "23505") throw joinError;
      void client.invalidateQueries({ queryKey: ["leagues", user!.id] });
      void client.invalidateQueries({
        queryKey: ["standings", user!.id, league.id],
      });
      navigate("/league/" + league.id, { replace: true });
    } catch {
      toast.error(t("dashboard.couldNotJoinLeague"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AppLayout>
      <section className="narrow-page season-form">
        <Link to="/leagues" className="text-action">
          <ChevronLeft size={17} />
          {t("common.back")}
        </Link>
        <h1 className="page-title">{t("dashboard.joinLeague")}</h1>
        <p className="subtle">{t("dashboard.enterInviteCode")}</p>
        <form className="titan-form" onSubmit={join}>
          <label className="field">
            {t("dashboard.inviteCode")}
            <input
              name="code"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              defaultValue={code}
            />
          </label>
          <button className="pill" disabled={busy}>
            {busy ? t("common.loading") : t("dashboard.joinButton")}
          </button>
        </form>
      </section>
    </AppLayout>
  );
}
