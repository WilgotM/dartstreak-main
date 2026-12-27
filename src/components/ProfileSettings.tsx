import { BoardControls } from "@/features/scoring/BoardControls";
import PartyPlayerMenu from "@/features/party/PartyPlayerMenu";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import SessionActions from "@/features/profile/SessionActions";

export function ProfileSettings() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const links = [
    ["/contact", t("common.contact")],
    ["/privacy", t("common.privacyPolicy")],
    ["/terms", t("common.termsOfService")],
  ];

  return (
    <div className="account-settings">
      <section>
        <h2>{t("profile.settings")}</h2>
        <Link
          className="account-row"
          to="?edit=email"
          state={{ fromAccount: true }}
        >
          <span>
            {t("profile.email")}
            <small>{user.email}</small>
            {user.new_email && (
              <small>
                {t("account.pendingEmail", { email: user.new_email })}
              </small>
            )}
          </span>
          <ChevronRight size={18} aria-hidden />
        </Link>
        <div className="account-row">
          <span>{t("common.language")}</span>
          <LanguageSwitch />
        </div>
        <PartyPlayerMenu settings />
        <BoardControls />
      </section>
      <section>
        <h2>{t("account.helpPrivacy")}</h2>
        {links.map(([to, label]) => (
          <Link className="account-row" key={to} to={to}>
            {label}
            <ChevronRight size={18} aria-hidden />
          </Link>
        ))}
        <button
          type="button"
          className="account-row"
          onClick={() =>
            window.dispatchEvent(new Event("open-cookie-settings"))
          }
        >
          {t("cookie.settingsButton")}
          <ChevronRight size={18} aria-hidden />
        </button>
      </section>
      <SessionActions />
    </div>
  );
}
