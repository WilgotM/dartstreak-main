import { BoardConnection } from "@/features/scoring/BoardConnection";
import { Component, lazy, Suspense, useEffect, type ReactNode } from "react";
import { tabs } from "@/navigation";
import { AppLayout } from "@/components/AppLayout";
import {
  BrowserRouter,
  Routes,
  Route,
  Outlet,
  useLocation,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/hooks/useAuth";
import Pending from "@/components/Pending";
import CookieConsent from "@/components/CookieConsent";
import { trackPageView } from "@/lib/analytics";
import { clearReturnPath } from "@/lib/returnPath";
import Index from "@/pages/Index";

import Account from "@/components/ProfileCompletionGuard";
const Auth = lazy(() => import("@/pages/Auth"));
const Leagues = lazy(tabs["/leagues"]);
const League = lazy(() => import("@/pages/League"));
const CreateLeague = lazy(() => import("@/pages/CreateLeague"));
const JoinLeague = lazy(() => import("@/pages/JoinLeague"));
const Profile = lazy(tabs["/profile"]);
const Stats = lazy(tabs["/stats"]);
const Training = lazy(tabs["/training"]);
const Golf = lazy(() => import("@/pages/TrainingGolf"));
const TicTacToe = lazy(() => import("@/pages/TrainingTicTacToe"));
const RedZone = lazy(() => import("@/pages/TrainingRedZone"));
const LastOrders = lazy(() => import("@/pages/TrainingLastOrders"));
const MiniGolf = lazy(() => import("@/pages/TrainingMiniGolf"));
const Bowling = lazy(() => import("@/pages/TrainingBowling"));
const StackAttack = lazy(() => import("@/pages/TrainingStackAttack"));
const Curling = lazy(() => import("@/pages/TrainingCurling"));
const MiniGolf3D = lazy(() => import("@/pages/TrainingMiniGolf3D"));
const FourInARow = lazy(() => import("@/pages/TrainingFourInARow"));
const FleetHunter = lazy(() => import("@/pages/TrainingFleetHunter"));
const BoardIsLava = lazy(() => import("@/pages/TrainingBoardIsLava"));
const Legal = lazy(() => import("@/pages/Legal"));
const NotFound = lazy(() => import("@/pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      retryDelay: 600,
      networkMode: "always",
    },
  },
});

class Boundary extends Component<
  { children: ReactNode; fallback: ReactNode; pathname: string },
  { failed: boolean; pathname: string }
> {
  state = { failed: false, pathname: this.props.pathname };
  static getDerivedStateFromProps(
    { pathname }: { pathname: string },
    state: { pathname: string },
  ) {
    return pathname === state.pathname ? null : { pathname, failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function AppRoutes() {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  useEffect(() => {
    trackPageView(pathname);
    if (!["/", "/auth", "/terms", "/privacy", "/contact"].includes(pathname))
      clearReturnPath();
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <Boundary
      pathname={pathname}
      fallback={
        <main className="error-view">
          <h1>{t("titan.loadError")}</h1>
          <button className="pill" onClick={() => location.reload()}>
            {t("titan.retry")}
          </button>
        </main>
      }
    >
      <Suspense fallback={<Pending />}>
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route
            element={
              <AppLayout>
                <Outlet />
              </AppLayout>
            }
          >
            <Route path="/" element={<Index><Training /></Index>} />
            <Route path="/training" element={<Training />} />
            <Route element={<Account embedded />}>
              <Route path="/dashboard" element={<Leagues home />} />
              <Route path="/leagues" element={<Leagues />} />
              <Route path="/profile/:id?" element={<Profile />} />
              <Route path="/stats" element={<Stats />} />
            </Route>
          </Route>
          <Route element={<Account />}>
            <Route path="/leagues/create" element={<CreateLeague />} />
            <Route path="/leagues/restart/:id" element={<CreateLeague />} />
            <Route path="/leagues/join" element={<JoinLeague />} />
            <Route path="/join/:code" element={<JoinLeague />} />
            <Route path="/league/:id" element={<League />} />
          </Route>
          <Route element={<Training key={pathname} />}>
            <Route path="/training/golf" element={<Golf />} />
            <Route path="/training/tic-tac-toe" element={<TicTacToe />} />
            <Route path="/training/red-zone" element={<RedZone />} />
            <Route path="/training/last-orders" element={<LastOrders />} />
            <Route path="/training/mini-golf" element={<MiniGolf />} />
            <Route path="/training/mini-golf-3d" element={<MiniGolf3D />} />
            <Route path="/training/bowling" element={<Bowling />} />
            <Route path="/training/stack-attack" element={<StackAttack />} />
            <Route path="/training/curling" element={<Curling />} />
            <Route path="/training/4-in-a-row" element={<FourInARow />} />
            <Route path="/training/fleet-hunter" element={<FleetHunter />} />
            <Route path="/training/the-board-is-lava" element={<BoardIsLava />} />
          </Route>
          {["/privacy", "/terms", "/contact"].map((path) => (
            <Route key={path} path={path} element={<Legal />} />
          ))}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Boundary>
  );
}

export default function App() {
  return (
    <BrowserRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BoardConnection />
          <AppRoutes />
          <CookieConsent />
          <Toaster />
        </AuthProvider>
      </QueryClientProvider>
    </BrowserRouter>
  );
}
