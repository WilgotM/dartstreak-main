import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  SlidersHorizontal,
} from "lucide-react";
import DartbotLevelSelect from "@/components/training/DartbotLevelSelect";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import DartProfile from "@/features/x01/DartProfile";
import type { PartyNames } from "@/features/party/usePartyNames";
import type { X01Settings } from "@/lib/x01Match";
import "@/features/x01/setup.css";

interface X01SetupProps {
  settings: X01Settings;
  onChange: (settings: X01Settings) => void;
  onStart: () => void;
  onBack?: () => void;
  playerName: string;
  group?: PartyNames;
  onNameChange: (name: string) => void;
}

type Choice<T> = { value: T; label: string };
interface SelectFieldProps<T> {
  id: string;
  label: string;
  value: T;
  options: Choice<T>[];
  onChange: (value: T) => void;
}

function SelectField<T extends string | number>({
  id,
  label,
  value,
  options,
  onChange,
}: SelectFieldProps<T>) {
  return (
    <div className="x01-field">
      <label htmlFor={id}>{label}</label>
      <Select
        value={String(value)}
        onValueChange={(next) => {
          const option = options.find((item) => String(item.value) === next);
          if (option) onChange(option.value);
        }}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="dartbot-menu" collisionPadding={12}>
          {options.map((option) => (
            <SelectItem key={option.value} value={String(option.value)}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const PRESETS = [101, 201, 301, 501, 701, 901, 1001];
const QUICK_STARTS = [301, 501, 701];

export default function X01Setup({
  settings,
  onChange,
  onStart,
  onBack,
  playerName,
  group,
  onNameChange,
}: X01SetupProps) {
  const { t } = useTranslation();
  const [custom, setCustom] = useState(!PRESETS.includes(settings.startScore));
  const [customScore, setCustomScore] = useState(String(settings.startScore));
  const change = <K extends keyof X01Settings>(key: K, value: X01Settings[K]) =>
    onChange({ ...settings, [key]: value });
  const targets = Array.from({ length: 11 }, (_, i) => ({
    value: i + 1,
    label: t("x01.firstTo", { count: i + 1 }),
  }));
  const sets = settings.format === "sets";
  const invalidScore =
    custom &&
    (!/^\d+$/.test(customScore) ||
      Number(customScore) < 2 ||
      Number(customScore) > 10001);
  const invalidRules =
    settings.startScore === 3 &&
    settings.inRule !== "straight" &&
    (settings.outRule === "double" ||
      (settings.inRule === "double" && settings.outRule === "master"));
  const extraScore = custom || !QUICK_STARTS.includes(settings.startScore);
  const selectStartScore = (value: string) => {
    setCustom(value === "custom");
    // Restore the displayed draft and the actual match score together.
    change("startScore", Number(value === "custom" ? customScore : value));
  };

  return (
    <section className="x01-setup page-width" aria-labelledby="x01-setup-title">
      {onBack && (
        <button type="button" className="x01-back" onClick={onBack}>
          <ChevronLeft size={18} aria-hidden="true" />
          {t("common.back")}
        </button>
      )}
      <header className="x01-setup-intro">
        <h1 className="page-title" id="x01-setup-title">
          {t("trainingHub.cards.x01.title")}
        </h1>
        <p>{t("x01.physicalBoard")}</p>
        <svg aria-hidden="true" focusable="false" viewBox="0 0 328 126">
          <g transform="translate(5 115) rotate(-15)">
            <DartProfile />
          </g>
        </svg>
      </header>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!invalidScore && !invalidRules) onStart();
        }}
      >
        <fieldset className="x01-settings-grid">
          <legend className="sr-only">{t("x01.matchSettings")}</legend>
          <div className="x01-fields">
            <div className="x01-field">
              <span id="x01-start-label">{t("x01.startScore")}</span>
              <div
                className="x01-starting-score"
                role="group"
                aria-labelledby="x01-start-label"
              >
                {QUICK_STARTS.map((score) => (
                  <button
                    type="button"
                    key={score}
                    aria-pressed={!custom && settings.startScore === score}
                    onClick={() => selectStartScore(String(score))}
                  >
                    {score}
                  </button>
                ))}
                <Select
                  value={custom ? "custom" : String(settings.startScore)}
                  onValueChange={selectStartScore}
                >
                  <SelectTrigger
                    id="x01-start-score"
                    data-selected={extraScore}
                    aria-labelledby="x01-start-label"
                  >
                    <span>
                      {extraScore && !custom
                        ? settings.startScore
                        : t("xgame.moreScores")}
                    </span>
                  </SelectTrigger>
                  <SelectContent className="dartbot-menu" collisionPadding={12}>
                    {PRESETS.map((score) => (
                      <SelectItem value={String(score)} key={score}>
                        {score}
                      </SelectItem>
                    ))}
                    <SelectItem value="custom">
                      {t("x01.customScore")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {custom && (
              <div className="x01-field">
                <label htmlFor="x01-custom-score">{t("x01.customScore")}</label>
                <Input
                  id="x01-custom-score"
                  value={customScore}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={5}
                  autoFocus
                  aria-invalid={invalidScore}
                  aria-describedby="x01-custom-hint"
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) => {
                    setCustomScore(event.target.value);
                    change("startScore", Number(event.target.value));
                  }}
                />
                <small id="x01-custom-hint">{t("x01.scoreRange")}</small>
              </div>
            )}
            <div className="x01-pair">
              <SelectField
                id="x01-in"
                label={t("x01.inRule")}
                value={settings.inRule}
                onChange={(value) => change("inRule", value)}
                options={[
                  { value: "straight", label: t("x01.entry.straight") },
                  { value: "double", label: t("x01.entry.double") },
                  { value: "master", label: t("x01.entry.master") },
                ]}
              />
              <SelectField
                id="x01-out"
                label={t("x01.outRule")}
                value={settings.outRule}
                onChange={(value) => change("outRule", value)}
                options={[
                  { value: "straight", label: t("x01.finish.straight") },
                  { value: "double", label: t("x01.finish.double") },
                  { value: "master", label: t("x01.finish.master") },
                ]}
              />
            </div>
            {invalidRules && (
              <p role="alert" className="x01-error">
                {t("x01.invalidRules")}
              </p>
            )}
            <div className="x01-pair">
              <div className="x01-field">
                <span id="x01-format-label">{t("x01.format")}</span>
                <ToggleGroup
                  type="single"
                  className="x01-segment"
                  aria-labelledby="x01-format-label"
                  value={settings.format}
                  onValueChange={(value) => {
                    if (value === "legs" || value === "sets")
                      change("format", value);
                  }}
                >
                  <ToggleGroupItem value="legs">
                    {t("x01.formats.legs")}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="sets">
                    {t("x01.formats.sets")}
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
              <SelectField
                id="x01-legs"
                label={t(sets ? "x01.legsPerSet" : "x01.legsToWin")}
                value={settings.legsToWin}
                options={targets}
                onChange={(value) => change("legsToWin", value)}
              />
            </div>
            {sets && (
              <SelectField
                id="x01-sets"
                label={t("x01.setsToWin")}
                value={settings.setsToWin}
                options={targets.slice(0, 7)}
                onChange={(value) => change("setsToWin", value)}
              />
            )}
          </div>

          <div className="x01-fields">
            <div className="x01-field x01-player">
              <label htmlFor="x01-name">{t("x01.playerName")}</label>
              <Input
                id="x01-name"
                readOnly={!!group?.names.length}
                maxLength={32}
                value={playerName}
                autoComplete="off"
                onChange={(event) => onNameChange(event.target.value)}
                placeholder={t("x01.you")}
              />
            </div>
            <DartbotLevelSelect
              levelId={settings.levelId}
              onLevelChange={(value) => change("levelId", value)}
              showHelp={false}
            />
            <div className="x01-pair">
              <SelectField
                id="x01-starter"
                label={t("x01.starter")}
                value={settings.starter}
                onChange={(value) => change("starter", value)}
                options={[
                  { value: "human", label: t("x01.starters.human") },
                  { value: "bot", label: t("x01.starters.bot") },
                  { value: "random", label: t("x01.starters.random") },
                  { value: "bull", label: t("x01.starters.bull") },
                ]}
              />
              <SelectField
                id="x01-next-starter"
                label={t("x01.nextStarter")}
                value={settings.nextStarter}
                onChange={(value) => change("nextStarter", value)}
                options={[
                  {
                    value: "alternate",
                    label: t("x01.nextStarters.alternate"),
                  },
                  { value: "winner", label: t("x01.nextStarters.winner") },
                  { value: "loser", label: t("x01.nextStarters.loser") },
                ]}
              />
            </div>
          </div>
        </fieldset>

        <div className="x01-setup-footer">
          <details className="x01-setup-options">
            <summary>
              <SlidersHorizontal aria-hidden="true" />
              {t("xgame.moreOptions")}
              <ChevronDown aria-hidden="true" />
            </summary>
            <div className="x01-settings-grid">
              <div className="x01-fields">
                <div className="x01-pair">
                  <SelectField
                    id="x01-pace"
                    label={t("x01.pace")}
                    value={settings.pace}
                    onChange={(value) => change("pace", value)}
                    options={[
                      { value: "match", label: t("x01.paces.match") },
                      { value: "quick", label: t("x01.paces.quick") },
                      { value: "relaxed", label: t("x01.paces.relaxed") },
                    ]}
                  />
                  <SelectField
                    id="x01-caller"
                    label={t("x01.caller")}
                    value={settings.caller}
                    onChange={(value) => change("caller", value)}
                    options={[
                      { value: "russ-bray", label: t("x01.callers.russBray") },
                      { value: "off", label: t("x01.callers.off") },
                    ]}
                  />
                </div>
                <p>{t("x01.callerHelp")}</p>
                <div>
                  <label className="x01-switch" htmlFor="x01-sound">
                    {t("x01.sound")}
                    <Switch
                      id="x01-sound"
                      checked={settings.sound}
                      onCheckedChange={(value) => change("sound", value)}
                    />
                  </label>
                  <label className="x01-switch" htmlFor="x01-hints">
                    {t("x01.hints")}
                    <Switch
                      id="x01-hints"
                      checked={settings.hints}
                      onCheckedChange={(value) => change("hints", value)}
                    />
                  </label>
                </div>
              </div>
              <div className="x01-fields">
                <p>{t("x01.rulesHelp")}</p>
                <p>{t("trainingDartbot.averageExplanation")}</p>
              </div>
            </div>
          </details>
          <button
            type="submit"
            className="pill x01-start"
            disabled={invalidScore || invalidRules}
          >
            {t("x01.startMatch")}
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
