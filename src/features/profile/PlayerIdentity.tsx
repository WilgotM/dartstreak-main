import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import CountryFlagBadge from "@/components/CountryFlagBadge";
import { getIntlLocale } from "@/i18n/languages";
import { getCountryName } from "@/lib/countries";
import type { Tables } from "@/integrations/supabase/types";

interface PlayerIdentityProps {
  player: Pick<
    Tables<"profiles">,
    "display_name" | "country_code" | "created_at"
  >;
  photo?: string;
}

export default function PlayerIdentity({ player, photo }: PlayerIdentityProps) {
  const { t, i18n } = useTranslation();
  const locale = getIntlLocale(i18n.resolvedLanguage || i18n.language);
  const name = player.display_name?.trim() || t("profile.unnamed");
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("");
  const country = player.country_code;
  const joined = new Date(player.created_at);

  return (
    <div className="account-identity">
      <div className="account-portrait" aria-hidden="true">
        <svg viewBox="0 0 100 100" fill="none" strokeWidth="3.5">
          <circle cx="50" cy="50" r="48" stroke="var(--hairline)" />
          <circle
            cx="50"
            cy="50"
            r="48"
            stroke="currentColor"
            pathLength="20"
            strokeDasharray=".92 1.08"
            transform="rotate(-98.28 50 50)"
          />
        </svg>
        <Avatar className="account-avatar">
          {photo && (
            <AvatarImage
              src={photo}
              alt=""
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          )}
          <AvatarFallback>{initials.toLocaleUpperCase(locale)}</AvatarFallback>
        </Avatar>
      </div>
      <div className="account-name">
        <h1 className="page-title">{name}</h1>
        {country && /^[a-z]{2}$/i.test(country) && (
          <p>
            <span aria-hidden="true">
              <CountryFlagBadge countryCode={country} size="md" />
            </span>
            {getCountryName(country, locale)}
          </p>
        )}
        {player.created_at && Number.isFinite(joined.getTime()) && (
          <p className="subtle">
            {t("profile.memberSince")}{" "}
            <time dateTime={player.created_at}>
              {joined.toLocaleDateString(locale, {
                month: "long",
                year: "numeric",
              })}
            </time>
          </p>
        )}
      </div>
    </div>
  );
}
