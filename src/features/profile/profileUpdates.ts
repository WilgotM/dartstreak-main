import { addDays } from "date-fns";
import { getCountryTimezone } from "@/lib/countries";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesUpdate } from "@/integrations/supabase/types";

export function changeAvailableAt(
  changedAt?: string | null,
  now = Date.now(),
): Date | null {
  if (!changedAt) return null;
  const available = addDays(new Date(changedAt), 7);
  return available.getTime() > now ? available : null;
}

type CurrentProfile = Pick<
  Tables<"profiles">,
  "display_name" | "country_code" | "timezone"
>;

export function profileChanges(
  profile: CurrentProfile,
  name: string,
  country: string,
  timezone: string,
): TablesUpdate<"profiles"> {
  const changes: TablesUpdate<"profiles"> = {};
  if (name.trim() !== profile.display_name.trim()) {
    changes.display_name = name.trim();
  }
  if (country.toUpperCase() !== profile.country_code?.toUpperCase()) {
    changes.country_code = country.toUpperCase();
    changes.country_timezone = getCountryTimezone(country);
  }
  if (timezone !== (profile.timezone || "Europe/Stockholm"))
    changes.timezone = timezone;
  return changes;
}

export async function saveProfile(
  userId: string,
  changes: TablesUpdate<"profiles">,
) {
  // The database enforces unique names and moves country memberships in
  // on_profile_country_change. One update covers the whole form atomically.
  const patch = changes.display_name
    ? { ...changes, display_name_changed_at: new Date().toISOString() }
    : changes;
  const { error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", userId)
    .select("id")
    .single();
  if (error) throw error;
}

export async function changeEmail(userId: string, email: string) {
  const { data, error } = await supabase.auth.updateUser({ email });
  if (error) throw error;
  try {
    await saveProfile(userId, { email_changed_at: new Date().toISOString() });
  } catch {
    // Auth already accepted this request. Do not send a second confirmation.
    return "partial" as const;
  }
  return data.user?.email === email ? ("saved" as const) : ("pending" as const);
}
