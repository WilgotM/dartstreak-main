import { useTranslation } from "react-i18next";
import PartyPanel, { type PanelProps } from "../PartyPanel";
import { events } from "./game";

export function Panel(props: PanelProps) {
  return (
    <PartyPanel
      {...props}
      prefix="lo"
      fallbackFocus=".lo-result .lo-primary, .lo-log, .lo-controls [data-next=true], .lo-menu .lo-primary, .lo-turn button:enabled, .match-menu-trigger:enabled"
    />
  );
}

export function Rules({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Panel title={t("trainingLastOrders.rules.title")} onClose={onClose} className="lo-rules">
      <ol>
        <li>{t("trainingLastOrders.rules.turn")}</li>
        <li>{t("trainingLastOrders.rules.cap")}</li>
        <li>{t("trainingLastOrders.rules.spill")}</li>
        <li>{t("trainingLastOrders.rules.bull")}</li>
        <li>{t("trainingLastOrders.rules.bartender")}</li>
        <li>{t("trainingLastOrders.rules.correction")}</li>
      </ol>
      <details>
        <summary>{t("trainingLastOrders.rules.events")}</summary>
        <dl>
          {events.map((event) => (
            <div key={event}>
              <dt>{t(`trainingLastOrders.events.${event}.name`)}</dt>
              <dd>{t(`trainingLastOrders.events.${event}.hint`)}</dd>
            </div>
          ))}
        </dl>
      </details>
    </Panel>
  );
}
