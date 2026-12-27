import { useLayoutEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useTranslation } from "react-i18next";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Minus,
  Pencil,
  Plus,
  UserRoundPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { isTV } from "@/tv";
import TVPlayerEditor from "./TVPlayerEditor";
import { useAuth } from "@/hooks/useAuth";
import DartbotSetup from "@/components/training/DartbotSetup";
import { DEFAULT_DARTBOT_LEVEL } from "@/lib/trainingDartbot";
import usePartyNames, { type PartyNames } from "./usePartyNames";
import {
  duplicateNames,
  MAX_PARTY_NAME_LENGTH,
  MAX_PARTY_PLAYERS,
  nameKey,
  partyLimit,
  type PartyGroup,
} from "./partyNames";
import "./playerMenu.css";

function PlayerEditor({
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
  const { names } = group;
  const [bot, setBot] = useState(!!group.botLevelId);
  const [levelId, setLevelId] = useState(
    group.botLevelId ?? DEFAULT_DARTBOT_LEVEL,
  );
  const [rows, setRows] = useState(() => {
    const me = profile?.display_name?.trim() ?? "";
    const initial = names.length
      ? names
      : [me.length <= MAX_PARTY_NAME_LENGTH ? me : "", ""];
    return initial.map((name, id) => ({
      name,
      id,
      active: !group.inactive?.includes(name),
    }));
  });
  const nextId = useRef(rows.length);
  const list = useRef<HTMLOListElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const focusRow = useRef<number | null>(null);
  const draft = rows.map(({ name }) => name.trim()).filter(Boolean);
  const duplicate = duplicateNames(draft);
  const missing = rows.some(
    ({ id, name }) => id < names.length && !name.trim(),
  );
  const clearing = rows.length === 0;
  const inactive = rows
    .filter((row) => !row.active && row.name.trim())
    .map((row) => row.name.trim());
  const count = draft.length - inactive.length;
  const limit =
    bot && count > 1 ? "party.players.botSolo" : partyLimit(slug, count, bot);
  const canSave =
    !limit &&
    !duplicate &&
    !missing &&
    (count > 0 || (!slug && clearing && names.length > 0));

  useLayoutEffect(() => {
    if (!rows.length) addButton.current?.focus();
    if (focusRow.current === null) return;
    list.current
      ?.querySelectorAll<HTMLInputElement>("input:not([type=checkbox])")
      .item(focusRow.current)?.focus();
    focusRow.current = null;
  }, [rows]);

  const add = () => {
    if (rows.length >= MAX_PARTY_PLAYERS) return;
    focusRow.current = rows.length;
    setRows([...rows, { id: nextId.current++, name: "", active: true }]);
  };

  const move = (from: number, to: number) => {
    const next = [...rows];
    [next[from], next[to]] = [next[to], next[from]];
    setRows(next);
  };

  return (
    <form
      className="player-editor"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave)
          onSave({
            names: draft,
            inactive,
            botLevelId: bot ? levelId : undefined,
          });
      }}
    >
      <Dialog.Title>{t("trainingLastOrders.roster")}</Dialog.Title>
      <Dialog.Description>{t("party.players.hint")}</Dialog.Description>
      <DartbotSetup
        enabled={bot}
        levelId={levelId}
        onEnabledChange={setBot}
        onLevelChange={setLevelId}
      />
      <ol ref={list}>
        {rows.map(({ name, id, active }, index) => {
          const label = t("trainingRedZone.setup.playerDefault", {
            index: index + 1,
          });
          const player = name.trim() || label;
          const last = index === rows.length - 1;
          return (
            <li key={id}>
              <label className="player-active">
                <input
                  type="checkbox"
                  checked={active}
                  aria-label={t("party.players.active", { player })}
                  onChange={() =>
                    setRows(
                      rows.map((row) =>
                        row.id === id ? { ...row, active: !active } : row,
                      ),
                    )
                  }
                />
              </label>
              <input
                autoComplete="off"
                autoCapitalize="words"
                spellCheck={false}
                aria-label={label}
                placeholder={label}
                value={name}
                maxLength={MAX_PARTY_NAME_LENGTH}
                aria-invalid={
                  !name.trim()
                    ? id < names.length
                    : duplicate &&
                      draft.filter((other) => nameKey(other) === nameKey(name))
                        .length > 1
                }
                enterKeyHint={
                  last && rows.length === MAX_PARTY_PLAYERS ? "done" : "next"
                }
                onChange={(event) => {
                  const next = [...rows];
                  next[index] = { id, active, name: event.target.value };
                  setRows(next);
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || event.nativeEvent.isComposing)
                    return;
                  if (
                    last &&
                    (rows.length === MAX_PARTY_PLAYERS || !name.trim())
                  )
                    return;
                  event.preventDefault();
                  if (last) add();
                  else
                    list.current
                      ?.querySelectorAll<HTMLInputElement>(
                        "input:not([type=checkbox])",
                      )
                      .item(index + 1)?.focus();
                }}
              />
              {rows.length > 1 && (
                <>
                  <button
                    type="button"
                    className="circle-button"
                    aria-label={t("party.players.up", { player })}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowUp size={17} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="circle-button"
                    aria-label={t("party.players.down", { player })}
                    disabled={last}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowDown size={17} aria-hidden />
                  </button>
                </>
              )}
              <button
                type="button"
                className="circle-button"
                aria-label={t("party.players.remove", { player })}
                onClick={() => {
                  focusRow.current = Math.min(index, rows.length - 2);
                  setRows(rows.filter((row) => row.id !== id));
                }}
              >
                <Minus size={18} aria-hidden />
              </button>
            </li>
          );
        })}
      </ol>
      {limit && <p role="alert">{t(limit, { count })}</p>}
      {(duplicate || missing) && (
        <p role="alert">
          {duplicate
            ? t("trainingRedZone.setup.duplicateNames")
            : t("party.players.missing")}
        </p>
      )}
      {!slug && clearing && names.length > 0 && (
        <p role="status">{t("party.players.clearing")}</p>
      )}
      <div className="player-editor-actions">
        {rows.length < MAX_PARTY_PLAYERS && (
          <button
            type="button"
            className="text-action"
            onClick={add}
            ref={addButton}
          >
            <Plus size={17} aria-hidden />
            {t("trainingRedZone.setup.addPlayer")}
          </button>
        )}
        {names.length > 0 && !clearing && (
          <button type="button" onClick={() => setRows([])}>
            {t("party.players.clear")}
          </button>
        )}
      </div>
      <button type="submit" className="pill" disabled={!canSave}>
        {t("common.save")}
      </button>
    </form>
  );
}

export default function PartyPlayerMenu({
  settings = false,
}: {
  settings?: boolean;
}) {
  const roster = usePartyNames();
  return <PlayerMenu roster={roster} settings={settings} />;
}

export function PlayerMenu({
  settings,
  roster,
  slug,
  onCancel,
}: {
  settings?: boolean;
  roster: PartyNames;
  slug?: string;
  onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const { names, save, group } = roster;
  const Editor = isTV ? TVPlayerEditor : PlayerEditor;
  const [open, setOpen] = useState(!!slug);
  const closeButton = useRef<HTMLButtonElement>(null);
  const count = t("party.players.count", { count: names.length });
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onCancel?.();
      }}
    >
      {settings ? (
        <Dialog.Trigger className="account-row">
          <span>
            {t("party.players.title")}{" "}
            <small>
              {names.length ? count : t("trainingRedZone.setup.addPlayer")}
            </small>
          </span>
          <ChevronRight size={18} aria-hidden />
        </Dialog.Trigger>
      ) : (
        <>
          <Dialog.Trigger className="ghost-pill player-menu">
            {names.length ? (
              <>
                <Users size={18} aria-hidden />
                {count}
                <Pencil size={14} aria-hidden />
              </>
            ) : (
              <>
                <UserRoundPlus size={18} aria-hidden />
                {t("party.players.add")}
              </>
            )}
          </Dialog.Trigger>
          {names.length > 0 && (
            <p className="player-summary">
              {(group.botLevelId
                ? [...names, t("trainingDartbot.name")]
                : names
              ).join(", ")}
            </p>
          )}
        </>
      )}
      <Dialog.Portal>
        <Dialog.Overlay className="player-overlay">
          <Dialog.Content
            className={isTV ? "player-dialog tv-player-dialog" : "player-dialog"}
            onOpenAutoFocus={(event) => {
              if (isTV) {
                event.preventDefault();
                (event.currentTarget as HTMLElement)
                  .querySelector<HTMLButtonElement>(".tv-pool button")?.focus();
                return;
              }
              // Reviewing a saved list should not open the phone keyboard.
              if (!names.length) {
                event.preventDefault();
                (event.currentTarget as HTMLElement)
                  .querySelector<HTMLInputElement>("li > input")
                  ?.focus();
                return;
              }
              event.preventDefault();
              closeButton.current?.focus();
            }}
          >
            <Editor
              group={group}
              slug={slug}
              onSave={(next) => {
                if (!save(next)) toast(t("party.players.temporary"));
                setOpen(false);
              }}
            />
            <Dialog.Close
              className="circle-button"
              aria-label={t("common.close")}
              ref={closeButton}
            >
              <X size={20} aria-hidden />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
