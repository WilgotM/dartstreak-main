import { useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppLayout, Footer } from "@/components/AppLayout";

export default function Legal() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const privacy = pathname === "/privacy";
  const contact = pathname === "/contact";
  const section = privacy ? "privacyPolicy" : contact ? "contact" : "terms";
  const { t: copy } = useTranslation(undefined, {
    keyPrefix: "legal." + section,
  });
  const list = (items: number[]) => (
    <ul className="list-disc pl-5 space-y-3">
      {items.map((n) => (
        <li key={n}>{copy("li" + n)}</li>
      ))}
    </ul>
  );

  return (
    <AppLayout>
      <article className="page-width max-w-2xl py-10 space-y-9 leading-relaxed text-muted-foreground">
        <button
          className="flex items-center gap-1 min-h-11"
          onClick={() =>
            window.history.state?.idx ? navigate(-1) : navigate("/")
          }
        >
          <ChevronLeft size={18} />
          {t("common.back")}
        </button>
        <header className="space-y-3">
          <h1 className="page-title text-foreground">{copy("title")}</h1>
          <p>{copy("p1")}</p>
        </header>
        {contact ? (
          <section>
            <h2 className="text-xl text-foreground">{copy("emailSupport")}</h2>
            <a className="text-primary" href="mailto:dartstreak@proton.me">
              dartstreak@proton.me
            </a>
          </section>
        ) : (
          Array.from({ length: privacy ? 6 : 4 }, (_, i) => i + 1).map((n) => (
            <section key={n} className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground tracking-tight">
                {copy("s" + n + "Title")}
              </h2>
              {(privacy ? n !== 2 : n === 1 || n === 3) && (
                <p>{copy("s" + n + "Text")}</p>
              )}
              {privacy && n === 2 && (
                <>
                  {list([1, 2, 3, 7, 8, 10])}
                  <p>{copy("dartbotTraining")}</p>
                  <p>{copy("x01Training")}</p>
                </>
              )}
              {privacy && n === 3 && list([4, 5, 6, 9])}
              {privacy && n === 5 && (
                <button
                  className="ghost-pill"
                  onClick={() =>
                    window.dispatchEvent(new Event("open-cookie-settings"))
                  }
                >
                  {t("cookie.settingsButton")}
                </button>
              )}
              {!privacy && n === 2 && (
                <>
                  <p>{copy("s2Text1")}</p>
                  <p>{copy("s2Text2")}</p>
                </>
              )}
              {!privacy && n === 3 && (
                <>
                  {list([1, 2, 3])}
                  <p>{copy("s3Text2")}</p>
                  <p>{copy("dartbotTraining")}</p>
                  <p>{copy("x01Training")}</p>
                </>
              )}
              {!privacy && n === 4 && list([4, 5])}
            </section>
          ))
        )}
        <Footer />
      </article>
    </AppLayout>
  );
}
