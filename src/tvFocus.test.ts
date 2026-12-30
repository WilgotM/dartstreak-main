import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, it } from "vitest";

// jsdom has no layout engine. Measure the scaled outline in an isolated browser.
const chrome = [
  process.env.CHROME_BIN,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((path) => path && existsSync(path));

it.skipIf(!chrome)("keeps the TV focus ring inside scrolling lists", () => {
  const css = [
    "./index.css",
    "./styles/tv.css",
    "./styles/leagues.css",
    "./features/party/tvPlayerEditor.css",
    "./features/party/miniGolf/scene.css",
  ].map((file) => readFileSync(new URL(file, import.meta.url), "utf8")).join("\n");
  // Headless Chrome can start with an inactive window. Apply the same rules
  // to the current item even when the OS doesn't grant the window focus.
  const html = `<!doctype html><html class="tv"><style>
    ${css.replace(/:focus(?![\w-])/g, "[data-focus]")}
    * { box-sizing: border-box; transition: none !important; animation: none !important; }
  </style><body>
    <div class="party"><dialog open class="tv-options"><div></div><div></div></dialog></div>
    <div class="tv-player-editor"><div class="tv-pool"></div></div>
    <div class="league-panel" role="dialog"><div class="seasons-list"></div></div>
    <div data-party-panel="mg"><div role="dialog"><div class="mg-course-list"></div></div></div>
    <script>
      const failures = [];
      const rows = {
        ".tv-options > div:last-child": "<button>Difficulty</button>",
        ".tv-pool": "<button>Player</button>",
        ".seasons-list": '<a href="#" class="panel-row">Season</a>',
        ".mg-course-list": '<button class="mg-course-row">Course</button>',
      };
      for (const [selector, row] of Object.entries(rows)) {
        const list = document.querySelector(selector);
        list.innerHTML = row.repeat(12);
        for (const item of list.children) {
          item.setAttribute("data-focus", "");
          item.scrollIntoView({block: "nearest"});
          const box = item.getBoundingClientRect();
          const clip = list.getBoundingClientRect();
          const style = getComputedStyle(item);
          const ring = (parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)) *
            (parseFloat(style.scale) || 1);
          const room = Math.min(box.left - clip.left, clip.left + list.clientWidth - box.right,
            box.top - clip.top, clip.top + list.clientHeight - box.bottom);
          if (style.outlineStyle === "none" ||
              !(ring > 0 && room >= ring) || list.scrollWidth > list.clientWidth) {
            failures.push({selector, room, ring});
            break;
          }
          item.removeAttribute("data-focus");
        }
      }
      document.body.textContent = JSON.stringify(failures);
    </script>`;
  const profile = mkdtempSync(join(tmpdir(), "tv-focus-"));
  try {
    const file = join(profile, "focus.html");
    writeFileSync(file, html);
    const result = execFileSync(chrome!, [
      "--headless", "--no-first-run", "--no-default-browser-check", "--disable-background-networking",
      "--user-data-dir=" + profile, "--window-size=1280,720", "--dump-dom",
      "--force-device-scale-factor=1.5", pathToFileURL(file).href,
    ], { encoding: "utf8", timeout: 15000, stdio: ["ignore", "pipe", "pipe"] });
    expect(result.match(/<body>(.*)<\/body>/)?.[1]).toBe("[]");
  } finally {
    rmSync(profile, { recursive: true, force: true });
  }
}, 20000);
