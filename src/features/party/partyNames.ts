import { local } from "@/lib/preferences";
import { DARTBOT_LEVELS } from "@/lib/trainingDartbot";

export const MAX_PARTY_PLAYERS = 8;
export const MAX_RECENT_PLAYERS = 24;
export const MAX_PARTY_NAME_LENGTH = 24;
const storageKey = "dartstreak.party.players.v1";

export interface PartyGroup {
  names: string[];
  inactive?: string[];
  recent?: string[];
  botLevelId?: number;
}
let temporary: PartyGroup | undefined;

export const nameKey = (name: string) => name.trim().normalize().toLowerCase();

export function recentPlayers(names: string[]) {
  const seen = new Set<string>();
  const pool: string[] = [];
  for (const value of names) {
    if (typeof value !== "string") continue;
    const name = value.trim();
    if (!name || name.length > MAX_PARTY_NAME_LENGTH || seen.has(nameKey(name)))
      continue;
    seen.add(nameKey(name));
    pool.push(name);
    if (pool.length === MAX_RECENT_PLAYERS) break;
  }
  return pool;
}

export function duplicateNames(names: string[]) {
  return new Set(names.map(nameKey)).size !== names.length;
}

export function activeNames(group: PartyGroup) {
  return group.names.filter((name) => !group.inactive?.includes(name));
}

export function partyCapacity(slug: string) {
  if (slug === "tic-tac-toe" || slug === "4-in-a-row")
    return { minimum: 2, maximum: 2 };
  return {
    minimum: slug === "last-orders" || slug === "red-zone" ? 2 : 1,
    maximum: MAX_PARTY_PLAYERS,
  };
}

export function partyLimit(slug: string, count: number, bot = false) {
  if (!count) return;
  const { minimum, maximum } = partyCapacity(slug);
  if (count > maximum)
    return "party.players.pair";
  if (!bot && count < minimum) return "party.players.minimum";
}

export function loadPartyGroup(): PartyGroup {
  if (temporary) return temporary;
  const saved = local.get(storageKey);
  if (saved) {
    try {
      const data = JSON.parse(saved);
      const { names, inactive, botLevelId } = Array.isArray(data)
        ? { names: data }
        : data;
      if (
        Array.isArray(names) &&
        names.length <= MAX_PARTY_PLAYERS &&
        names.every(
          (name) =>
            typeof name === "string" &&
            name.trim() &&
            name.length <= MAX_PARTY_NAME_LENGTH,
        ) &&
        !duplicateNames(names)
      ) {
        const group: PartyGroup = { names: names.map((name) => name.trim()) };
        if (Array.isArray(data.recent))
          group.recent = recentPlayers(data.recent);
        if (
          Array.isArray(inactive) &&
          group.names.some((name) => !inactive.includes(name))
        )
          group.inactive = group.names.filter((name) =>
            inactive.includes(name),
          );
        if (
          activeNames(group).length === 1 &&
          DARTBOT_LEVELS.some((level) => level.id === botLevelId)
        )
          group.botLevelId = botLevelId;
        return group;
      }
    } catch {
      // Ignore damaged preferences.
    }
  }
  return { names: [] };
}

export function savePartyGroup(group: PartyGroup) {
  const value = group.names.length ? JSON.stringify(group) : null;
  local.set(storageKey, value);
  const saved = local.get(storageKey) === value;
  temporary = saved ? undefined : group;
  return saved;
}
