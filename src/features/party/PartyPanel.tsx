import { isTV } from "@/tv";
import { useRef, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";

export interface PanelProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

export default function PartyPanel({
  title,
  children,
  onClose,
  className = "",
  prefix,
  fallbackFocus,
}: PanelProps & { prefix: string; fallbackFocus: string }) {
  const { t } = useTranslation();
  const trigger = useRef(document.activeElement);
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay data-party-panel={prefix} className={prefix + "-dimmer"}>
          <Dialog.Content
            className={prefix + "-panel " + className}
            aria-describedby={undefined}
            onEscapeKeyDown={(event) => {
              if (isTV && document.activeElement?.matches('[data-adjusting="true"]'))
                event.preventDefault();
            }}
            onOpenAutoFocus={(event) => {
              if (!isTV) return;
              const panel = event.currentTarget as HTMLElement;
              const cancel =
                panel.querySelector<HTMLButtonElement>(
                  '.mg-throws [aria-pressed="true"], .lava-entries [aria-pressed="true"], .fh-edits [aria-pressed="true"], [data-tv-autofocus]',
                ) ??
                panel.querySelector<HTMLButtonElement>(":scope > .ghost-pill:last-child");
              if (!cancel || cancel.disabled) return;
              event.preventDefault();
              cancel.focus({ preventScroll: true });
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (document.querySelector("." + prefix + "-panel")) return;
              const button = trigger.current;
              if (
                button instanceof HTMLElement &&
                button.isConnected &&
                !button.matches(":disabled, body")
              ) {
                button.focus({ preventScroll: true });
                return;
              }
              // Starting, finishing and correcting visits may remove the opener.
              const next = document.querySelector<HTMLElement>(fallbackFocus);
              next?.focus({ preventScroll: true });
            }}
          >
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className={prefix + "-icon"} aria-label={t("common.close")}>
              <X aria-hidden />
            </Dialog.Close>
            {children}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
