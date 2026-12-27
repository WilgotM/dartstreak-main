import type { ReactNode } from "react";
import { tabs, preload } from "@/navigation";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { Logo } from "@/components/Logo";
import NavIcon from "@/components/NavIcon";
import { LanguageSwitch } from "@/components/LanguageSwitch";

function Navigation() {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const links = [
    {
      icon: "games",
      label: t("titan.games"),
      path: "/training",
      active: pathname === "/" || pathname.startsWith("/training"),
    },
    {
      icon: "leagues",
      label: t("nav.leagues"),
      path: "/leagues",
      active: pathname.startsWith("/league") || pathname === "/dashboard",
    },
    {
      icon: "stats",
      label: t("titan.stats"),
      path: "/stats",
      active: pathname === "/stats",
    },
    {
      icon: "profile",
      label: t("nav.profile"),
      path: "/profile",
      active: pathname.startsWith("/profile"),
    },
  ] as const;

  return (
    <nav className="titan-nav">
      {links.map(({ icon, active, path, label }) => (
        <Link
          key={icon}
          to={path}
          onPointerEnter={() => preload(tabs[path])}
          onPointerDown={() => preload(tabs[path])}
          onFocus={() => preload(tabs[path])}
          aria-current={active ? "page" : undefined}
        >
          <NavIcon name={icon} />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function Header({ guest = false, navigation = !guest }: { guest?: boolean; navigation?: boolean }) {
  return (
    <header className={guest ? "titan-header guest-header" : "titan-header"}>
      <div>
        <Link className="brand-link" to="/">
          <Logo />
        </Link>
        {navigation && <Navigation />}
        {guest && <LanguageSwitch />}
      </div>
    </header>
  );
}

export function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="site-footer">
      <Link to="/privacy">{t("common.privacyPolicy")}</Link>
      <Link to="/terms">{t("common.termsOfService")}</Link>
      <Link to="/contact">{t("common.contact")}</Link>
    </footer>
  );
}

export function AppLayout({
  children,
  hideNav = false,
}: {
  children: ReactNode;
  hideNav?: boolean;
}) {
  const { user } = useAuth();
  return (
    <div className={hideNav ? "immersive" : "titan-shell"}>
      {!hideNav && <Header guest={!user} navigation />}
      <main className="titan-main" id="main">
        {children}
      </main>
    </div>
  );
}
