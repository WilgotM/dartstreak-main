import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AppLayout } from "@/components/AppLayout";
import Pending from "@/components/Pending";
import { Switch } from "@/components/ui/switch";
import LeagueError from "@/features/leagues/LeagueError";
import { useLeague } from "@/features/leagues/queries";
import { dayKey, midnight, type League } from "@/features/leagues/model";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import "@/styles/leagues.css";

export default function CreateLeague() {
  const { id } = useParams();
  const { user, profile } = useAuth();
  const { t } = useTranslation();
  const league = useLeague(id, user!.id);
  if (id && league.isPending)
    return (
      <AppLayout>
        <Pending />
      </AppLayout>
    );
  if (
    id &&
    (!league.data ||
      league.data.is_system ||
      league.data.created_by !== user!.id)
  ) {
    return <LeagueError message={t("league.couldNotFindLeague")} />;
  }
  return (
    <AppLayout>
      <SeasonForm
        userId={user!.id}
        zone={profile?.timezone || "Europe/Stockholm"}
        prior={league.data}
      />
    </AppLayout>
  );
}

function SeasonForm({
  userId,
  zone,
  prior,
}: {
  userId: string;
  zone: string;
  prior?: League;
}) {
  const client = useQueryClient();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [camera, setCamera] = useState(prior?.camera_required ?? true);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const today = dayKey(zone);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const name = prior?.name || String(form.get("name")).trim();
    const date = String(form.get("date"));
    const length = Number(form.get("length"));
    if (!name) return toast.error(t("dashboard.enterLeagueName"));
    if (!Number.isInteger(length) || length < 1 || length > 52)
      return toast.error(t("league.invalidRounds"));
    if (date < dayKey(zone) || !Number.isFinite(Date.parse(date)))
      return toast.error(t("league.invalidStartDate"));
    setBusy(true);
    try {
      const { data: created, error } = await supabase
        .from("leagues")
        .insert({
          name,
          total_rounds: length,
          round_start_day: new Date(date).getUTCDay() || 7,
          started_at: midnight(date, zone).toISOString(),
          league_timezone: zone,
          created_by: userId,
          camera_required: camera,
        })
        .select("id,invite_code")
        .single();
      if (error) throw error;
      // The membership policy permits signing up only your own account.
      const { error: joinError } = await supabase
        .from("league_members")
        .insert({ league_id: created.id, user_id: userId });
      if (joinError && joinError.code !== "23505") {
        setCode(created.invite_code);
        return;
      }
      void client.invalidateQueries({ queryKey: ["leagues", userId] });
      navigate("/league/" + created.id, {
        replace: true,
        state: { created: true },
      });
    } catch {
      toast.error(t("dashboard.couldNotCreateLeague"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="narrow-page season-form">
      <Link
        className="text-action"
        to={prior ? "/league/" + prior.id : "/leagues"}
      >
        <ChevronLeft size={17} />
        {t("common.back")}
      </Link>
      <h1 className="page-title">
        {prior ? t("league.startNewSeason") : t("dashboard.createLeague")}
      </h1>
      {code ? (
        <>
          <p role="alert">{t("titan.waiting", { code })}</p>
          <Link className="pill" to={"/join/" + code}>
            {t("dashboard.join")}
          </Link>
        </>
      ) : (
        <form className="titan-form" onSubmit={submit}>
          {prior && <p className="subtle">{t("titan.seasonHint")}</p>}
          <label className="field">
            {t("dashboard.leagueName")}
            <input
              name="name"
              required
              maxLength={70}
              readOnly={!!prior}
              defaultValue={prior?.name}
            />
          </label>
          <label className="field">
            {t("dashboard.numberOfRounds")}
            <input
              name="length"
              type="number"
              inputMode="numeric"
              min={1}
              max={52}
              required
              defaultValue={prior?.total_rounds || 4}
            />
          </label>
          <label className="field">
            {t("dashboard.leagueStarts")}
            <input
              name="date"
              type="date"
              required
              min={today}
              defaultValue={today}
            />
          </label>
          <div className="panel-row">
            <div>
              <label htmlFor="camera">{t("dashboard.cameraRequirement")}</label>
              <br />
              <small>{t("dashboard.cameraRequirementDesc")}</small>
            </div>
            <Switch id="camera" checked={camera} onCheckedChange={setCamera} />
          </div>
          <button className="pill" disabled={busy}>
            {busy
              ? t("common.loading")
              : prior
                ? t("league.startNewSeason")
                : t("dashboard.create")}
          </button>
        </form>
      )}
    </section>
  );
}
