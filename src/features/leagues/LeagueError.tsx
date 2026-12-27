import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";

export default function LeagueError(
  props: React.ComponentProps<typeof LeagueMessage>,
) {
  return (
    <AppLayout>
      <LeagueMessage {...props} />
    </AppLayout>
  );
}

export function LeagueMessage({
  retry,
  message,
}: {
  retry?: () => void;
  message?: string;
}) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="error-view">
      <h1>{message || t("titan.loadError")}</h1>
      {retry && (
        <button className="pill" onClick={retry}>
          {t("titan.retry")}
        </button>
      )}
      <div>
        <Link to="/leagues" className="text-action">
          {t("titan.menu")}
        </Link>
      </div>
    </div>
  );
}
