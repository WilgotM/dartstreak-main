import { useTranslation } from "react-i18next";

export default function Pending() {
  const { t } = useTranslation();
  return (
    <div className="pending" role="status">
      <span className="sr-only">{t("common.loading")}</span>
    </div>
  );
}
