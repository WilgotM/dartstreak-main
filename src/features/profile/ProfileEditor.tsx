import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { z } from "zod";
import { useAuth } from "@/hooks/useAuth";
import { getIntlLocale } from "@/i18n/languages";
import CountrySelect from "@/components/CountrySelect";
import TimeZoneField from "@/features/profile/TimeZoneField";
import {
  changeAvailableAt,
  changeEmail,
  profileChanges,
  saveProfile,
} from "@/features/profile/profileUpdates";

function useCooldown(changedAt: string | null) {
  const [, updateClock] = useState(0);
  const unlockTime = changeAvailableAt(changedAt)?.getTime();
  useEffect(() => {
    if (!unlockTime) return;
    const timeout = window.setTimeout(
      () => updateClock(Date.now()),
      unlockTime - Date.now() + 1,
    );
    return () => window.clearTimeout(timeout);
  }, [unlockTime]);
  return unlockTime;
}

export default function ProfileEditor({ mode }: { mode: "profile" | "email" }) {
  const { user, profile, refreshProfile } = useAuth();
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  const editingEmail = mode === "email";
  const [email, setEmail] = useState("");
  const [name, setName] = useState(profile.display_name);
  const [country, setCountry] = useState(profile.country_code || "");
  const currentZone = profile.timezone || "Europe/Stockholm";
  const [timezone, setTimezone] = useState(currentZone);
  const unlockTime = useCooldown(
    editingEmail ? profile.email_changed_at : profile.display_name_changed_at,
  );
  const changes = profileChanges(profile, name, country, timezone);
  const newEmail = email.trim();
  const hasChanges = editingEmail
    ? !unlockTime &&
      newEmail &&
      newEmail.toLowerCase() !== user.email?.toLowerCase()
    : Object.keys(changes).length > 0;
  const locale = getIntlLocale(i18n.resolvedLanguage || i18n.language);
  const cooldown = unlockTime
    ? t("account.availableOn", {
        date: new Date(unlockTime).toLocaleString(locale, {
          dateStyle: "long",
          timeStyle: "short",
        }),
      })
    : t("account.changeDelay");

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  function close() {
    if (location.state?.fromAccount) navigate(-1);
    else navigate("/profile", { replace: true });
  }

  const update = useMutation({
    mutationFn: async () => {
      if (editingEmail && !z.string().email().safeParse(newEmail).success)
        throw new Error(t("auth.invalidEmail"));
      if (
        !editingEmail &&
        changes.display_name !== undefined &&
        name.trim().length < 2
      )
        throw new Error(t("auth.nameMinLength"));
      if (!editingEmail && !country)
        throw new Error(t("profile.countryRequired"));
      if (unlockTime && (editingEmail || changes.display_name !== undefined))
        throw new Error(cooldown);

      let result: "saved" | "pending" | "partial" = "saved";
      try {
        if (editingEmail) result = await changeEmail(user.id, newEmail);
        else await saveProfile(user.id, changes);
      } catch (error) {
        const code = (error as { code?: string })?.code;
        if (code === "23505" && changes.display_name)
          throw new Error(t("auth.usernameTaken"));
        if (code === "email_exists" || code === "user_already_exists")
          throw new Error(t("auth.emailAlreadyRegistered"));
        throw new Error(t("profile.updateError"));
      }

      try {
        await refreshProfile();
      } catch {
        return "refresh" as const;
      }
      return result;
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (update.isPending || !hasChanges) return;
    update.mutate(undefined, {
      onSuccess: (result) => {
        if (result === "partial") toast.warning(t("account.emailPartial"));
        else if (result === "refresh") toast.warning(t("account.refreshError"));
        else
          toast.success(
            result === "pending"
              ? t("profile.emailUpdated")
              : t("account.saved"),
          );
        close();
      },
    });
  }

  return (
    <form
      className="account-editor"
      noValidate
      onSubmit={submit}
      aria-busy={update.isPending}
    >
      <h2 tabIndex={-1} ref={heading}>
        {editingEmail ? t("account.changeEmail") : t("account.editProfile")}
      </h2>
      <fieldset
        className="titan-form"
        disabled={update.isPending}
        onChange={() => {
          if (update.isError) update.reset();
        }}
      >
        {editingEmail ? (
          <div className="field">
            <label htmlFor="account-email">{t("account.newEmail")}</label>
            <input
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={user.email}
              disabled={!!unlockTime}
              id="account-email"
              aria-describedby="email-hint"
            />
            <small id="email-hint">
              {!unlockTime && t("account.confirmEmail")} {cooldown}
            </small>
          </div>
        ) : (
          <>
            <div className="field">
              <label htmlFor="account-name">{t("profile.username")}</label>
              <input
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={32}
                disabled={!!unlockTime}
                id="account-name"
                aria-describedby="name-hint"
              />
              <small id="name-hint">{cooldown}</small>
            </div>
            <div className="field">
              <label htmlFor="account-country">{t("profile.country")}</label>
              <CountrySelect
                id="account-country"
                value={country}
                disabled={update.isPending}
                onChange={(value) => {
                  setCountry(value);
                  update.reset();
                }}
              />
              <small>{t("account.countryHint")}</small>
            </div>
            <TimeZoneField
              current={currentZone}
              value={timezone}
              onChange={setTimezone}
            />
          </>
        )}
        {update.error && <p role="alert">{update.error.message}</p>}
        <div className="account-actions">
          <button
            type="submit"
            className="pill"
            disabled={!hasChanges || update.isPending}
          >
            {update.isPending ? t("common.loading") : t("common.save")}
          </button>
          <button type="button" className="text-action" onClick={close}>
            {t("common.cancel")}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
