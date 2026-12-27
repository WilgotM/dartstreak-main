import { session } from "@/lib/preferences";
// Supabase OAuth returns to the site root. Preserve only known internal destinations.
const key = "dartstreak:return";
export function rememberPath(path?: string) {
  if (
    path &&
    /^\/(?:join|league|leagues|profile|stats)(?:\/[\w-]+){0,2}$/.test(path)
  ) {
    session.set(key, path);
  }
}
export function returnPath() {
  const target = session.get(key);
  const pending = session.get("pendingLeagueCode");
  if (
    target &&
    /^\/(?:join|league|leagues|profile|stats)(?:\/[\w-]+){0,2}$/.test(target)
  )
    return target;
  if (pending && /^[a-z0-9-]+$/i.test(pending)) return "/join/" + pending;
  return "/";
}
export function clearReturnPath() {
  session.set("pendingLeagueCode", null);
  session.set(key, null);
}
