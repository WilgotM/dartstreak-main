import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";

type Choice = { value: string; label: string; color?: string };

// The Android host routes Back to the topmost native dialog. Keep just one
// focusable option so a long timezone list never needs a spatial layout scan.
export function TVChoice({
  id,
  title,
  value,
  options,
  onChange,
  disabled,
}: {
  id?: string;
  disabled?: boolean;
  title: string;
  value: string;
  options: Choice[];
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = options.findIndex((o) => o.value === value);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(Math.max(0, selected));
  const move = useCallback(
    (next: number) => {
      const target = Math.max(0, Math.min(options.length - 1, next));
      setIndex(target);
      const button = dialog.current?.lastElementChild?.children.item(
        target,
      ) as HTMLButtonElement | null;
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: "nearest", behavior: "instant" });
    },
    [options.length],
  );
  useLayoutEffect(() => {
    if (open) {
      dialog.current?.showModal();
      move(selected);
    }
  }, [open, selected, move]);

  return (
    <>
      <button
        type="button"
        className="tv-choice"
        id={id}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={options[selected]?.color ? title : undefined}
        onClick={() => setOpen(true)}
      >
        {options[selected]?.color ? (
          <i style={{ backgroundColor: value }} />
        ) : (
          (options[selected]?.label ?? title)
        )}
        <ChevronRight aria-hidden />
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        className="tv-options"
        aria-label={title}
        onKeyDown={(event) => {
          const delta = {
            ArrowUp: -1,
            ArrowDown: 1,
            ArrowLeft: -8,
            ArrowRight: 8,
          }[event.key];
          if (delta === undefined) return;
          event.preventDefault();
          move(index + delta);
        }}
      >
        <div>
          <h2>{title}</h2>
          <span>‹ {t("common.back")}</span>
        </div>
        <div>
          {open &&
            options.map((option, i) => (
              <button
                type="button"
                key={option.value}
                tabIndex={i === index ? 0 : -1}
                aria-pressed={i === selected}
                onClick={() => {
                  setOpen(false);
                  onChange(option.value);
                  dialog.current?.close();
                }}
              >
                {option.color && (
                  <i style={{ backgroundColor: option.color }} />
                )}
                {option.label}
                {i === selected && <Check aria-hidden />}
              </button>
            ))}
        </div>
      </dialog>
    </>
  );
}
