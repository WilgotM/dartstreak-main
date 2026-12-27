import { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import DartbotSetup from "@/components/training/DartbotSetup";
import { useAuth } from "@/hooks/useAuth";
import { DEFAULT_DARTBOT_LEVEL } from "@/lib/trainingDartbot";
import {
  activeNames,
  MAX_PARTY_NAME_LENGTH,
  nameKey,
  partyCapacity,
  partyLimit,
  recentPlayers,
  type PartyGroup,
} from "./partyNames";
import "./tvPlayerEditor.css";

export default function TVPlayerEditor({
  group,
  slug,
  onSave,
}: {
  group: PartyGroup;
  slug?: string;
  onSave: (group: PartyGroup) => void;
}) {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const [pool, setPool] = useState(() =>
    recentPlayers([
      ...group.names,
      ...(group.recent ?? []),
      profile?.display_name ?? "",
    ]),
  );
  const [selected, setSelected] = useState(() => activeNames(group));
  const [bot, setBot] = useState(!!group.botLevelId);
  const [levelId, setLevelId] = useState(
    group.botLevelId ?? DEFAULT_DARTBOT_LEVEL,
  );
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const addButton = useRef<HTMLButtonElement>(null);
  const count = selected.length;
  const max = bot ? 1 : partyCapacity(slug).maximum;
  const limit =
    bot && count > 1 ? "party.players.botSolo" : partyLimit(slug, count, bot);
  const clearing = !slug && !pool.length && !!group.names.length;
  const canSave = !adding && !limit && (count > 0 || clearing);
  const name = draft.trim();
  const duplicate = pool.some((other) => nameKey(other) === nameKey(name));

  function toggle(player: string) {
    if (selected.includes(player))
      setSelected(selected.filter((other) => other !== player));
    else if (max === 1) setSelected([player]);
    else if (count < max) setSelected([...selected, player]);
  }

  function finishAdding() {
    setAdding(false);
    setDraft("");
    addButton.current?.focus();
  }

  return (
    <form
      className="tv-player-editor"
      onSubmit={(event) => {
        event.preventDefault();
        if (adding) {
          if (!name || duplicate) return;
          setPool([name, ...pool]);
          toggle(name);
          finishAdding();
        } else if (canSave) {
          onSave({
            names: selected,
            recent: recentPlayers([...selected, ...pool]),
            botLevelId: bot && count ? levelId : undefined,
          });
        }
      }}
    >
      <Dialog.Title>{t("trainingLastOrders.roster")}</Dialog.Title>
      <Dialog.Description>{t("party.players.tvHint")}</Dialog.Description>
      <DartbotSetup
        enabled={bot}
        levelId={levelId}
        onEnabledChange={setBot}
        onLevelChange={setLevelId}
      />
      <div className="tv-pool-label">
        <h3>{t("party.players.recent")}</h3>
        <span aria-live="polite">{count} / {max}</span>
      </div>
      <div className="tv-pool">
        {pool.map((player) => {
          const index = selected.indexOf(player);
          return (
            <button
              type="button"
              key={player}
              aria-pressed={index >= 0}
              disabled={index < 0 && max > 1 && count >= max}
              onClick={() => toggle(player)}
            >
              <span aria-hidden>{index >= 0 ? index + 1 : null}</span>
              <bdi>{player}</bdi>
            </button>
          );
        })}
        <button
          ref={addButton}
          type="button"
          className="tv-pool-add"
          disabled={max > 1 && count >= max}
          onClick={() => setAdding(true)}
        >
          <Plus aria-hidden size={22} />
          {t("trainingRedZone.setup.addPlayer")}
        </button>
      </div>
      {adding && (
        <div className="tv-pool-entry">
          <input
            autoFocus
            autoComplete="off"
            maxLength={MAX_PARTY_NAME_LENGTH}
            aria-label={t("party.players.newName")}
            placeholder={t("party.players.newName")}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="submit" className="pill" disabled={!name || duplicate}>
            <Check aria-hidden size={20} />
            {t("trainingRedZone.setup.addPlayer")}
          </button>
          <button type="button" onClick={finishAdding}>{t("common.cancel")}</button>
        </div>
      )}
      {adding && duplicate && <p role="alert">{t("trainingRedZone.setup.duplicateNames")}</p>}
      {limit && <p role="alert">{t(limit, { count })}</p>}
      {clearing && <p role="status">{t("party.players.clearing")}</p>}
      {!adding && (
        <div className="tv-pool-footer">
          <button type="button" disabled={!count} onClick={() => setSelected([])}>
            {t("party.players.deselect")}
          </button>
          {!slug && pool.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelected([]);
                setPool([]);
                addButton.current?.focus();
              }}
            >
              {t("party.players.forget")}
            </button>
          )}
          <button type="submit" className="pill" disabled={!canSave}>
            {t("common.save")}
          </button>
        </div>
      )}
    </form>
  );
}
