import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Header } from "@/components/AppLayout";

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <>
      <Header guest />
      <main className="error-view">
        <h1>{t("legal.notFound.title")}</h1>
        <Link className="pill" to="/">
          {t("nav.home")}
        </Link>
      </main>
    </>
  );
}
