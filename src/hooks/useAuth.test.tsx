// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./useAuth";

const api = vi.hoisted(() => ({
  insert: vi.fn(),
  oauth: vi.fn().mockResolvedValue({ error: null }),
  read: vi.fn(),
  unsubscribe: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (callback: (event: string, data: unknown) => void) => {
        callback("INITIAL_SESSION", {
          user: { id: "old-id", user_metadata: { name: "Google name" } },
        });
        return { data: { subscription: { unsubscribe: api.unsubscribe } } };
      },
      signInWithOAuth: api.oauth,
    },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: api.read }) }),
      insert: api.insert,
    }),
    rpc: async () => ({ error: null }),
  },
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function session() {
  const client = new QueryClient();
  return renderHook(useAuth, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    ),
  });
}

it("restores an existing profile without replacing it with OAuth metadata", async () => {
  const profile = {
    id: "old-id",
    display_name: "Old name",
    country_code: "SE",
    country_timezone: "Europe/Stockholm",
  };
  api.read.mockResolvedValue({ data: profile, error: null });
  const { result, unmount } = session();
  await waitFor(() => expect(result.current.profile).toEqual(profile));
  expect(api.insert).not.toHaveBeenCalled();
  unmount();
  expect(api.unsubscribe).toHaveBeenCalledOnce();
});

it("recovers a missing legacy profile and uses the same Google redirect origin", async () => {
  api.read.mockResolvedValue({ data: null, error: null });
  api.insert.mockImplementation((data) => ({
    select: () => ({ single: async () => ({ data }) }),
  }));
  const { result } = session();
  await waitFor(() =>
    expect(result.current.profile?.display_name).toBe("Google name"),
  );
  expect(api.insert).toHaveBeenCalledOnce();
  await result.current.signInWithGoogle();
  expect(api.oauth).toHaveBeenCalledWith({
    provider: "google",
    options: { redirectTo: window.location.origin },
  });
});
