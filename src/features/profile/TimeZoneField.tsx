import { isTV } from "@/tv";
import { TVChoice } from "@/components/TVChoice";
import { useMemo } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { COUNTRIES } from "@/lib/countries";

function optionsFor(current: string) {
  const { supportedValuesOf } = Intl as typeof Intl & {
    supportedValuesOf?: (key: "timeZone") => string[];
  };
  const supported =
    supportedValuesOf?.("timeZone") ??
    COUNTRIES.map(({ timezone }) => timezone);
  // Keep legacy choices even if the device uses another canonical IANA name.
  return [
    ...new Set([
      current,
      "UTC",
      "America/Chicago",
      "America/Los_Angeles",
      "Australia/Sydney",
      ...supported,
    ]),
  ].sort();
}

interface TimeZoneFieldProps {
  current: string;
  value: string;
  onChange: (value: string) => void;
}

export default function TimeZoneField({
  current,
  value,
  onChange,
}: TimeZoneFieldProps) {
  const { t } = useTranslation();
  const options = useMemo(() => optionsFor(current), [current]);

  return (
    <div className="field">
      <label htmlFor="account-timezone">{t("profile.timezone")}</label>
      {isTV ? (
        <TVChoice id="account-timezone" title={t("profile.timezone")} value={value}
          onChange={onChange}
          options={options.map((zone) => ({ value: zone, label: zone.replace(/_/g, " ") }))}
        />
      ) : (
      <div className="account-zone">
        <select
          id="account-timezone"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby="zone-hint"
        >
          {options.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <ChevronDown size={16} aria-hidden />
      </div>
      )}
      <small id="zone-hint">{t("profile.timezoneDescription")}</small>
    </div>
  );
}
