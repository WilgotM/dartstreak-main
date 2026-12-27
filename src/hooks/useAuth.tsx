import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getCountryTimezone } from "@/lib/countries";

const fields =
  "id,display_name,timezone,country_code,country_timezone,created_at,display_name_changed_at,email_changed_at";
const readProfile = (id: string) =>
  supabase.from("profiles").select(fields).eq("id", id).maybeSingle();

async function loadProfile(user: User) {
  const { data, error } = await readProfile(user.id);
  if (error) throw error;
  if (data) return data;

  // Older OAuth accounts can predate the profile trigger. Never update an existing row here.
  const meta = user.user_metadata;
  const preferred = String(
    meta.display_name || meta.full_name || meta.name || "",
  )
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 32);
  const country = meta.country_code?.toUpperCase() || null;
  const fallback = "Player" + user.id.slice(0, 8);
  for (const display_name of preferred.length > 1
    ? [preferred, fallback]
    : [fallback]) {
    const created = await supabase
      .from("profiles")
      .insert({
        id: user.id,
        display_name,
        country_code: country,
        country_timezone: country ? getCountryTimezone(country) : null,
      })
      .select(fields)
      .single();
    if (created.data) return created.data;
    if (created.error?.code !== "23505") throw created.error;
    const concurrent = await readProfile(user.id);
    if (concurrent.data) return concurrent.data;
    if (concurrent.error) throw concurrent.error;
  }
  throw new Error("Missing profile");
}

type Profile = Awaited<ReturnType<typeof loadProfile>>;
type Result = Promise<{ error: Error | null }>;
interface AuthState {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  profileError: boolean;
  isPasswordRecovery: boolean;
  signUp: (
    email: string,
    password: string,
    displayName: string,
    countryCode: string,
  ) => Promise<{ error: Error | null; confirmation: boolean }>;
  signIn: (email: string, password: string) => Result;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Result;
  updatePassword: (password: string) => Result;
  signInWithGoogle: () => Result;
  createProfile: (displayName: string, countryCode: string) => Result;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [session, setSession] = useState<Session | null | undefined>();
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const lastAccount = useRef<string>(undefined);
  const user = session?.user ?? null;
  const profileKey = ["profile", user?.id];
  const query = useQuery({
    queryKey: profileKey,
    queryFn: () => loadProfile(user!),
    enabled: !!user,
    staleTime: 300_000,
    retry: 1,
  });
  const profile = query.data ?? null;

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "PASSWORD_RECOVERY") setIsPasswordRecovery(true);
      if (event === "SIGNED_OUT") setIsPasswordRecovery(false);
      if (lastAccount.current && lastAccount.current !== next?.user.id)
        client.clear();
      lastAccount.current = next?.user.id;
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (!profile?.country_code || !profile.country_timezone) return;
    let active = true;
    const ensure = async () => {
      const { error } = await supabase.rpc("ensure_system_memberships", {
        p_user_id: profile.id,
      });
      if (active && !error)
        void client.invalidateQueries({ queryKey: ["leagues", profile.id] });
    };
    void ensure();
    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - checked > 3_600_000
      ) {
        checked = Date.now();
        void ensure();
      }
    };
    let checked = Date.now();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [client, profile?.country_code, profile?.country_timezone, profile?.id]);

  const value: AuthState = {
    user,
    session: session ?? null,
    profile,
    loading: session === undefined || (!!user && query.isPending),
    profileError: query.isError && !profile,
    isPasswordRecovery,
    async refreshProfile() {
      await query.refetch();
    },
    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      return { error };
    },
    async signInWithGoogle() {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin },
      });
      return { error };
    },
    async signUp(email, password, displayName, countryCode) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin + "/",
          data: {
            display_name: displayName,
            country_code: countryCode,
            country_timezone: getCountryTimezone(countryCode),
          },
        },
      });
      return { error, confirmation: !error && !data.session };
    },
    async signOut() {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
    async resetPassword(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + "/auth",
      });
      return { error };
    },
    async updatePassword(password) {
      const { error } = await supabase.auth.updateUser({ password });
      if (!error) setIsPasswordRecovery(false);
      return { error };
    },
    async createProfile(displayName, countryCode) {
      if (!user) return { error: new Error("Missing user") };
      const { data, error } = await supabase
        .from("profiles")
        .upsert(
          {
            id: user.id,
            display_name: displayName,
            country_code: countryCode,
            country_timezone: getCountryTimezone(countryCode),
          },
          { onConflict: "id" },
        )
        .select(fields)
        .single();
      if (data) client.setQueryData(profileKey, data);
      return { error };
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("Missing AuthProvider");
  return auth;
}
