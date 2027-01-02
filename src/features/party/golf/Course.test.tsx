import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import Course from "./Course";

it("renders every regulation and playoff flag with its own artwork references", () => {
  const html = renderToStaticMarkup(
    <>
      {Array.from({ length: 20 }, (_, i) => (
        <Course key={i} hole={i + 1} score={1} />
      ))}
    </>,
  );
  const islands = html.match(/<svg\b.*?<\/svg>/gs) ?? [];
  expect(islands).toHaveLength(20);
  const seen = new Set<string>();
  islands.forEach((island, index) => {
    expect(island).toContain(">" + (index + 1) + "</text>");
    const ids = new Set(
      Array.from(island.matchAll(/ id="([^"]+)"/g), (match) => match[1]),
    );
    for (const id of ids) {
      expect(seen.has(id)).toBe(false);
      seen.add(id);
    }
    for (const match of island.matchAll(/(?:href="#|url\(#)([^")]+)/g))
      expect(ids.has(match[1])).toBe(true);
    expect(island).toContain("golf-spark");
  });
});
