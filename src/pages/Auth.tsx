import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Footer, Header } from "@/components/AppLayout";
import Pending from "@/components/Pending";
import CountrySelect from "@/components/CountrySelect";
import GoogleButton from "@/components/GoogleButton";
import { rememberPath, returnPath } from "@/lib/returnPath";
import "@/styles/public.css";

type Mode = "login" | "signup" | "forgot" | "recover";

export default function Auth() {
  const { t } = useTranslation();
  const { state, search } = useLocation();
  const auth = useAuth();
  const [selected, setMode] = useState<Mode>(
    state?.mode === "signup" || search === "?signup" ? "signup" : "login",
  );
  const mode = auth.isPasswordRecovery ? "recover" : selected;
  const [busy, setBusy] = useState(false);
  const [country, setCountry] = useState("");
  const [notice, setNotice] = useState("");
  const login = mode === "login";
  const signup = mode === "signup";

  useEffect(() => {
    if (!auth.user) rememberPath(state?.from);
  }, [auth.user, state]);

  if (auth.loading && !auth.isPasswordRecovery) return <Pending />;
  if (auth.user && !auth.isPasswordRecovery)
    return <Navigate to={returnPath()} replace />;

  const switchMode = (next: Mode) => {
    setNotice("");
    setMode(next);
  };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const input = new FormData(e.currentTarget);
    const email = String(input.get("email") ?? "").trim();
    const password = String(input.get("password") ?? "");
    const name = String(input.get("name") ?? "")
      .trim()
      .replace(/\s+/g, " ");
    if (signup && name.length < 2) return toast.error(t("auth.nameMinLength"));
    if (signup && !country) return toast.error(t("profile.countryRequired"));
    setBusy(true);
    setNotice("");
    try {
      if (signup) {
        const { data } = await supabase
          .from("profiles")
          .select("id")
          .eq("display_name", name)
          .maybeSingle();
        if (data) return toast.error(t("auth.usernameTaken"));
        const { error, confirmation } = await auth.signUp(
          email,
          password,
          name,
          country,
        );
        if (error) {
          if (/already registered/i.test(error.message))
            return toast.error(t("auth.emailAlreadyRegistered"));
          if (/duplicate key|display_name_unique/i.test(error.message))
            return toast.error(t("auth.usernameTaken"));
          throw error;
        }
        if (confirmation) {
          setNotice(t("titan.confirmEmail"));
          setMode("login");
        }
      } else if (login) {
        const { error } = await auth.signIn(email, password);
        if (error) {
          if (/invalid login credentials/i.test(error.message))
            return toast.error(t("auth.wrongCredentials"));
          throw error;
        }
      } else if (mode === "forgot") {
        const { error } = await auth.resetPassword(email);
        if (error) throw error;
        setNotice(t("auth.resetEmailSent"));
        setMode("login");
      } else {
        const { error } = await auth.updatePassword(password);
        if (error) throw error;
        toast.success(t("auth.passwordUpdated"));
      }
    } catch {
      toast.error(signup ? t("auth.signupError") : t("auth.loginError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="guest-page">
      <Header guest />
      <main className="narrow-page auth-content">
        <h1 className="page-title">
          {login
            ? t("auth.login")
            : signup
              ? t("auth.signup")
              : mode === "forgot"
                ? t("auth.forgotPassword")
                : t("auth.newPassword")}
        </h1>
        {notice && (
          <p role="status" className="text-primary">
            {notice}
          </p>
        )}
        {mode === "forgot" && (
          <p className="subtle">{t("auth.forgotPasswordDesc")}</p>
        )}
        {(signup || login) && (
          <>
            <GoogleButton />
            <div className="or-divider">{t("common.or")}</div>
          </>
        )}
        <form className="titan-form" onSubmit={submit}>
          {signup && (
            <>
              <label className="field">
                {t("auth.displayName")}
                <input
                  name="name"
                  required
                  autoComplete="nickname"
                  minLength={2}
                  maxLength={32}
                />
              </label>
              <div className="field">
                <label htmlFor="signup-country">{t("profile.country")}</label>
                <CountrySelect
                  id="signup-country"
                  value={country}
                  onChange={setCountry}
                />
              </div>
            </>
          )}
          {mode !== "recover" && (
            <label className="field">
              {t("auth.email")}
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                autoCapitalize="none"
                inputMode="email"
              />
            </label>
          )}
          {mode !== "forgot" && (
            <label className="field">
              {mode === "recover" ? t("auth.newPassword") : t("auth.password")}
              <input
                type="password"
                name="password"
                required
                minLength={login ? 1 : 6}
                autoComplete={login ? "current-password" : "new-password"}
              />
            </label>
          )}
          {login && (
            <button
              type="button"
              className="auth-forgot"
              onClick={() => switchMode("forgot")}
            >
              {t("auth.forgotPassword")}
            </button>
          )}
          <button
            type="submit"
            className={login || signup ? "ghost-pill" : "pill"}
            disabled={busy}
          >
            {busy
              ? t("common.loading")
              : login
                ? t("auth.login")
                : signup
                  ? t("auth.signup")
                  : mode === "forgot"
                    ? t("auth.sendResetLink")
                    : t("auth.updatePassword")}
          </button>
        </form>
        {mode !== "recover" && (
          <button
            className="auth-alt"
            disabled={busy}
            onClick={() => switchMode(login ? "signup" : "login")}
          >
            {login
              ? t("auth.noAccount")
              : signup
                ? t("auth.hasAccount")
                : t("common.back")}
          </button>
        )}
        {signup && (
          <p className="auth-legal">
            {t("auth.byContinuing")}{" "}
            <Link to="/terms">{t("common.termsOfService")}</Link>{" "}
            {t("common.and")}{" "}
            <Link to="/privacy">{t("common.privacyPolicy")}</Link>.
          </p>
        )}
      </main>
      <Footer />
    </div>
  );
}
