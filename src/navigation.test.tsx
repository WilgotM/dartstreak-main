// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "@/App";
import { ready } from "@/i18n";
import { useLeague } from "@/features/leagues/queries";

const api = vi.hoisted(() => ({ from: vi.fn(), loading: false }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: api }));
vi.mock("@/hooks/useAuth", () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => ({
    loading: api.loading,
    user: { id: "alice", user_metadata: {}, email: "alice@example.org" },
    profile: {
      id: "alice",
      display_name: "Alice",
      country_code: "SE",
      country_timezone: "Europe/Stockholm",
      created_at: "2024-01-01",
    },
  }),
}));

beforeEach(async () => {
  await ready;
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  );
  vi.stubEnv("VITE_GA_MEASUREMENT_ID", "");
  api.loading = false;
  api.from.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("keeps the navigation mounted and clickable after cancelling the profile dialog", async () => {
  window.history.replaceState(null, "", "/profile");
  render(<App />);
  await screen.findByText("Alice", {}, { timeout: 4000 });
  const nav = screen.getByRole("navigation");
  expect(screen.queryByRole("switch")).toBeNull();
  fireEvent.click(document.querySelector(".account-delete")!);
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getAllByRole("button")[0]);
  await waitFor(() =>
    expect(document.body.style.pointerEvents).not.toBe("none"),
  );
  expect(screen.queryByRole("alertdialog")).toBeNull();
  fireEvent.click(nav.querySelector('a[href="/training"]')!);
  await waitFor(
    () => expect(document.querySelector('a[href="/training/mini-golf"]')).toBeTruthy(),
    { timeout: 4000 },
  );
  expect(document.querySelector('[href="/training/x01"]')).toBeNull();
  expect(screen.getByRole("navigation")).toBe(nav);
  fireEvent.click(nav.querySelector('a[href="/profile"]')!);
  await screen.findByText("Alice");
  expect(screen.getByRole("navigation")).toBe(nav);
});

it("shows the missing page for a retired game link", async () => {
  window.history.replaceState(null, "", "/training/x01");
  render(<App />);
  await waitFor(() => expect(document.querySelector("main.error-view")).toBeTruthy());
});

it("does not block a local game while the account is loading", async () => {
  api.loading = true;
  vi.stubGlobal("localStorage", undefined);
  vi.stubGlobal("sessionStorage", undefined);
  window.history.replaceState(null, "", "/training/red-zone");
  render(<App />);
  await screen.findByText("Red Zone Survival", {}, { timeout: 4000 });
  expect(api.from).not.toHaveBeenCalled();
});

it("uses fresh list data only for its owner and refreshes invalidated leagues", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30000, retry: false } },
  });
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  client.setQueryData(["leagues", "alice"], [{ id: "league", name: "cached" }]);
  const request = {
    select: () => request,
    eq: () => request,
    abortSignal: () => request,
    single: async () => ({ data: { id: "league", name: "fresh" } }),
  };
  api.from.mockReturnValue(request);
  const first = renderHook(() => useLeague("league", "alice"), { wrapper });
  expect(first.result.current.data?.name).toBe("cached");
  expect(api.from).not.toHaveBeenCalled();
  first.unmount();
  const other = renderHook(() => useLeague("league", "bob"), { wrapper });
  expect(other.result.current.data).toBeUndefined();
  await waitFor(() => expect(other.result.current.data?.name).toBe("fresh"));
  client.removeQueries({ queryKey: ["league", "alice"] });
  await client.invalidateQueries({ queryKey: ["leagues", "alice"] });
  const again = renderHook(() => useLeague("league", "alice"), { wrapper });
  await waitFor(() => expect(again.result.current.data?.name).toBe("fresh"));
});
