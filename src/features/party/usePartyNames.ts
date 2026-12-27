import { useOutletContext } from "react-router-dom";
import { useState } from "react";
import {
  activeNames,
  loadPartyGroup,
  savePartyGroup,
  type PartyGroup,
} from "./partyNames";

export default function usePartyNames() {
  // Keep the exact group checked on entry, even if another tab edits it.
  const selected = useOutletContext<PartyGroup | null>();
  const [group, setGroup] = useState(() => selected ?? loadPartyGroup());
  function save(next: PartyGroup) {
    const saved = savePartyGroup(next);
    setGroup(next);
    return saved;
  }
  return { group, names: activeNames(group), save };
}

export type PartyNames = ReturnType<typeof usePartyNames>;
