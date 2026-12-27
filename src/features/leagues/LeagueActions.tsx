import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ChevronRight, Copy, Link2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { getIntlLocale } from "@/i18n/languages";
import { useHistory } from "./queries";
import type { League, Period } from "./model";

export default function LeagueActions({
  league,
  userId,
  period,
  open,
  onClose,
}: {
  league: League;
  userId: string;
  period: Period;
  open: boolean;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const history = useHistory(league, open);
  const owner = !league.is_system && league.created_by === userId;
  const format = (date: Date) =>
    new Intl.DateTimeFormat(getIntlLocale(i18n.language), {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);

  async function changeCamera(camera_required: boolean) {
    setBusy(true);
    const { data, error } = await supabase
      .from("leagues")
      .update({ camera_required })
      .eq("id", league.id)
      .select("id")
      .single();
    setBusy(false);
    if (!data || error)
      return toast.error(t("league.cameraRequirementUpdateError"));
    client.setQueryData(["league", userId, league.id], {
      ...league,
      camera_required,
    });
    void client.invalidateQueries({ queryKey: ["leagues", userId] });
    toast.success(t("league.cameraRequirementUpdated"));
  }

  async function remove() {
    setBusy(true);
    const { error, count } = owner
      ? await supabase
          .from("leagues")
          .delete({ count: "exact" })
          .eq("id", league.id)
      : await supabase
          .from("league_members")
          .delete({ count: "exact" })
          .eq("league_id", league.id)
          .eq("user_id", userId);
    setBusy(false);
    if (error || count === 0)
      return toast.error(
        owner ? t("league.couldNotDelete") : t("league.couldNotLeave"),
      );
    void client.invalidateQueries({ queryKey: ["leagues", userId] });
    void client.invalidateQueries({
      queryKey: ["standings", userId, league.id],
      refetchType: "none",
    });
    void client.invalidateQueries({ queryKey: ["stats", userId] });
    toast.success(owner ? t("league.leagueDeleted") : t("league.leagueLeft"));
    navigate("/leagues", { replace: true });
  }
  async function copy(link: boolean) {
    try {
      await navigator.clipboard.writeText(
        link
          ? location.origin + "/join/" + encodeURIComponent(league.invite_code)
          : league.invite_code,
      );
      setCopied(!link);
      toast.success(link ? t("titan.copied") : t("league.inviteCodeCopied"));
    } catch {
      toast.error(t("titan.copyFailed"));
    }
  }
  const close = () => {
    setConfirm(false);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <DialogContent className="league-panel" aria-describedby={undefined}>
        <DialogTitle>
          {confirm
            ? owner
              ? t("league.deleteConfirmTitle")
              : t("league.leaveConfirmTitle")
            : t("titan.info")}
        </DialogTitle>
        {confirm ? (
          <>
            <p className="subtle">
              {owner
                ? t("league.deleteConfirmDesc", { name: league.name })
                : t("league.leaveConfirmDesc")}
            </p>
            <button className="pill danger" disabled={busy} onClick={remove}>
              {owner ? t("league.deleteLeague") : t("league.leave")}
            </button>
            <button
              className="ghost-pill"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              {t("common.cancel")}
            </button>
          </>
        ) : (
          <>
            {owner && period.status !== "finished" && (
              <div>
                <div className="panel-row">
                  <div>
                    <small>{t("dashboard.inviteCode")}</small>
                    <div className="invite-value">{league.invite_code}</div>
                  </div>
                  <button
                    type="button"
                    className="circle-button"
                    aria-label={t("dashboard.inviteCode")}
                    onClick={() => copy(false)}
                  >
                    {copied ? <Check /> : <Copy size={19} />}
                  </button>
                </div>
                <button className="text-action" onClick={() => copy(true)}>
                  <Link2 size={17} />
                  {t("titan.copyLink")}
                </button>
              </div>
            )}
            <div className="panel-row">
              <div>
                <h3 id="camera-label">{t("league.cameraRequirementTitle")}</h3>
                <small>
                  {league.camera_required !== false
                    ? t("league.cameraRequiredDesc")
                    : t("league.cameraNotRequiredDesc")}
                </small>
              </div>
              {owner && period.status !== "finished" && (
                <Switch
                  aria-labelledby="camera-label"
                  checked={league.camera_required !== false}
                  disabled={busy}
                  onCheckedChange={changeCamera}
                />
              )}
            </div>
            <dl>
              {period.start && (
                <>
                  <dt>{t("league.startsOn")}</dt>
                  <dd>{format(period.start)}</dd>
                </>
              )}
              {period.end && (
                <>
                  <dt>{t("league.endsAtYourTimezone")}</dt>
                  <dd>{format(period.end)}</dd>
                </>
              )}
            </dl>
            {history.data?.length > 1 && (
              <div>
                <h3>{t("league.historyView")}</h3>
                <div className="seasons-list">
                  {history.data.map((season) => (
                    <Link
                      className="panel-row"
                      key={season.id}
                      to={"/league/" + season.id}
                      onClick={close}
                    >
                      {season.season_key}{" "}
                      {season.id === league.id ? (
                        <Check size={18} />
                      ) : (
                        <ChevronRight size={18} />
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {history.isError && (
              <button onClick={() => history.refetch()}>
                {t("titan.retry")}
              </button>
            )}
            {!league.is_system && (
              <button
                className="danger danger-link"
                onClick={() => setConfirm(true)}
              >
                {owner ? t("league.deleteLeague") : t("league.leave")}
              </button>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
