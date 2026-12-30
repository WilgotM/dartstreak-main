const controls =
  "a[href],button,input,select,textarea,summary,[tabindex],[contenteditable=true]";
const launchButtons = [
  ".party-start",
  ".lo-menu .lo-primary",
  ".mg-go",
  ".four-launch .pill",
  ".fh-deploy",
  ".lava-play",
  ".roster-launch .pill",
].join(",");
type Target = HTMLElement | SVGElement;

function available(element: Target) {
  return (
    element.tabIndex >= 0 &&
    !element.matches(":disabled") &&
    !element.closest(
      "[inert],[aria-hidden=true],[hidden],[data-state=closed][role=dialog]",
    ) &&
    element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility === "visible"
  );
}

function scope() {
  const dialogs = document.querySelectorAll<HTMLElement>(
    "dialog[open],.mg-dimmer > [role=alert],[role=dialog]:not([data-state=closed]),[role=alertdialog],[role=listbox],[role=menu]",
  );
  return (
    dialogs[dialogs.length - 1] ??
    document.querySelector<HTMLElement>(".privacy-choice") ??
    document.body
  );
}

// Prefer the next control in the same row/column, including wide actions
// which overlap the focused control even when their centres are far apart.
export function distance(from: DOMRect, to: DOMRect, key: string) {
  const vertical = key === "ArrowUp" || key === "ArrowDown";
  const reverse = key === "ArrowUp" || key === "ArrowLeft";
  const [a, b] = reverse ? [to, from] : [from, to];
  const gap = vertical ? b.top - a.bottom : b.left - a.right;
  const forward = vertical
    ? b.top + b.bottom - a.top - a.bottom
    : b.left + b.right - a.left - a.right;
  if (forward < 2) return Infinity;
  const across = vertical
    ? Math.max(a.left - b.right, b.left - a.right)
    : Math.max(a.top - b.bottom, b.top - a.bottom);
  const offset =
    Math.abs(
      vertical
        ? a.left + a.right - b.left - b.right
        : a.top + a.bottom - b.top - b.bottom,
    ) / 2;
  if (across >= 0 && gap < -4) return Infinity;
  return Math.max(0, gap) + Math.max(0, across) * 2 + offset * 0.15;
}

function focus(target: Target) {
  target.focus({ preventScroll: true });
  if (target.matches(".game-link")) {
    if (window.scrollY) window.scrollTo(0, 0);
    return;
  }
  target.scrollIntoView({
    behavior: "instant",
    block: "nearest",
    inline: "nearest",
  });
}

// A single horizontal shelf. Up and Down leave it for adjacent menus.
export function gameNeighbor(index: number, key: string, count: number) {
  if (key === "ArrowLeft") return Math.max(0, index - 1);
  if (key === "ArrowRight") return Math.min(count - 1, index + 1);
  return null;
}

export function startTVNavigation() {
  const playing = '[data-tv-playing="true"]';
  let dialogMatch: Element | null = null;
  let idleTimer: number;
  let visibleMatch: Element | null = null;
  function hideFocus() {
    visibleMatch?.removeAttribute("data-tv-navigating");
    visibleMatch = null;
    window.clearTimeout(idleTimer);
  }
  function showFocus(match: Element) {
    if (visibleMatch !== match) hideFocus();
    visibleMatch = match;
    match.setAttribute("data-tv-navigating", "");
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(hideFocus, 3000);
  }
  document.addEventListener("keydown", (event) => {
    const match = document.activeElement?.closest(playing);
    if (!match || scope() !== document.body) return;
    if (event.key === "Enter" && (visibleMatch !== match || event.repeat)) {
      // A held OK must never activate the control we just revealed.
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    showFocus(match);
  }, true);
  document.addEventListener("pointerdown", (event) => {
    const match = event.target instanceof Element && event.target.closest(playing);
    if (match && scope() === document.body) showFocus(match);
  }, true);
  let lastGame = "";
  let pathname = "";
  let frame = 0;
  function recover() {
    frame = 0;
    if (visibleMatch && (!visibleMatch.isConnected || !visibleMatch.matches(playing)))
      hideFocus();
    const root = scope();
    // Restore the ring after a dialog, even if its timer elapsed while open.
    if (root !== document.body) {
      dialogMatch = document.querySelector(playing);
    } else if (dialogMatch) {
      if (dialogMatch.isConnected && dialogMatch.matches(playing)) showFocus(dialogMatch);
      dialogMatch = null;
    }
    const active = document.activeElement;
    const changed = pathname !== location.pathname;
    pathname = location.pathname;
    if (
      (!changed || root !== document.body) &&
      active instanceof Element &&
      active.matches(controls) &&
      root.contains(active) &&
      available(active as Target)
    )
      return;
    const targets = Array.from(root.querySelectorAll<Target>(controls)).filter(
      available,
    );
    const preferred =
      targets.find((el) => el.matches("[data-tv-autofocus]")) ??
      targets.find(
        (el) =>
          el.matches("a.game-link") && el.getAttribute("href") === lastGame,
      ) ??
      targets.find((el) => el.matches("a.game-link,.privacy-choice button")) ??
      targets.find((el) => el.matches(launchButtons)) ??
      targets.find((el) => el.closest("main") && !el.closest("header")) ??
      targets[0];
    if (preferred) focus(preferred);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(recover);
  }
  document.addEventListener("focusin", (event) => {
    const target = event.target;
    if (target instanceof Element && target.matches("a.game-link"))
      lastGame = target.getAttribute("href") ?? "";
  });
  function navigate(event: KeyboardEvent) {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const active = document.activeElement as Target | null;
    const key = event.key;
    if (
      key === "Escape" &&
      active?.closest(".titan-header, .game-heading, .game-hub > .text-action, .game-hub .site-footer") &&
      scope() === document.body
    ) {
      const current = document.querySelector<Target>(".game-link[data-current=true]");
      if (current) {
        event.preventDefault();
        focus(current);
        return;
      }
    }
    if (
      key === "Enter" &&
      active?.matches("input[type=checkbox],input[type=radio]")
    ) {
      event.preventDefault();
      if (!event.repeat) (active as HTMLInputElement).click();
      return;
    }
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key))
      return;
    const vertical = key === "ArrowUp" || key === "ArrowDown";
    if (
      !vertical &&
      active?.matches(
        "input:not([type=checkbox],[type=radio]),textarea,[contenteditable=true]",
      )
    )
      return;
    event.preventDefault();
    const root = scope();
    if (root === document.body && active?.matches(".game-list > a.game-link")) {
      if (key === "ArrowUp") {
        const players = document.querySelector<Target>(".game-heading .player-menu");
        if (players) return focus(players);
      }
      const tiles = Array.from(active.parentElement!.children);
      const next = gameNeighbor(tiles.indexOf(active), key, tiles.length);
      if (next !== null) {
        if (tiles[next] !== active) focus(tiles[next] as Target);
        return;
      }
    }
    if (root === document.body && active?.matches(".game-heading button") && !vertical) {
      const sibling = document.querySelector<Target>(
        key === "ArrowLeft" ? ".game-heading .board-menu" : ".game-heading .player-menu",
      );
      if (sibling && sibling !== active) focus(sibling);
      return;
    }
    if (
      vertical &&
      root === document.body &&
      active?.matches(
        key === "ArrowDown"
          ? ".game-heading button"
          : ".game-hub > .text-action, .game-hub .site-footer a",
      )
    ) {
      const current = document.querySelector<Target>(
        ".game-link[data-current=true]",
      );
      if (current) return focus(current);
    }
    if (!active || !root.contains(active) || !available(active))
      return recover();
    const from = active.getBoundingClientRect();
    let best = Infinity;
    let next: Target | undefined;
    for (const target of root.querySelectorAll<Target>(controls)) {
      if (
        target === active ||
        target.matches(".game-link[data-current=false]") ||
        !available(target)
      )
        continue;
      const score = distance(from, target.getBoundingClientRect(), key);
      if (score < best) {
        best = score;
        next = target;
      }
    }
    if (next) focus(next);
    else if (vertical) {
      // Let the remote read long rules and legal pages beyond their last link.
      let container = active.parentElement;
      while (
        container &&
        (container.scrollHeight <= container.clientHeight ||
          !/auto|scroll/.test(getComputedStyle(container).overflowY))
      )
        container = container.parentElement;
      if (container || root === document.body)
        (container ?? window).scrollBy(0, key === "ArrowUp" ? -240 : 240);
    }
  }
  // Radix opens a closed select on arrow keys. Reserve those keys for
  // navigation until OK opens the list, then let Radix handle its options.
  document.addEventListener(
    "keydown",
    (event) => {
      if (
        event.key.startsWith("Arrow") &&
        event.target instanceof Element &&
        event.target.matches("[role=combobox][aria-expanded=false]")
      ) {
        navigate(event);
        if (event.defaultPrevented) event.stopPropagation();
      }
    },
    true,
  );
  document.addEventListener("keydown", navigate);
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [
      "disabled",
      "hidden",
      "aria-hidden",
      "open",
      "data-stage",
      "data-tv-playing",
      "tabindex",
    ],
  });
  window.addEventListener("popstate", schedule);
  schedule();
}
