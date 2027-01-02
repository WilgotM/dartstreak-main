import { describe, expect, it } from "vitest";
import { contactCues } from "./sound";
import type { Contact } from "./physics";

const hit = (at: number, force: number, kind: Contact["kind"] = "pin"): Contact =>
  ({ at, force, kind, x: (at - 100) / 180 });

describe("Bowling contact sounds", () => {
  it("preserves pin clacks beside other impacts and uses the strongest close contact", () => {
    const contacts = [hit(80, 2, "floor"), hit(81, 1), hit(82, 9, "ball"), hit(87, 6), hit(103, 3)];
    const cues = contactCues(contacts, false);
    expect(cues.map(({ cue, at }) => [cue, at])).toEqual([
      ["drop", 80], ["impact", 82], ["pin2", 87], ["pin1", 103],
    ]);
    expect(cues[2].pan).toBeLessThan(0);
    expect(cues[3].pan).toBeGreaterThan(0);
    expect(cues[2].gain).toBeGreaterThan(cues[3].gain);
    expect(contactCues(contacts, false)).toEqual(cues);
  });

  it("uses a softer clack for a glancing blow and limits bursts in reduced motion", () => {
    const taps = [hit(10, 0.7), hit(26, 3), hit(51, 8), hit(160, 1)];
    expect(contactCues(taps, false).map((s) => s.cue)).toEqual(["pin0", "pin1", "pin2", "pin0"]);
    expect(contactCues(taps, true).map((s) => s.at)).toEqual([51, 160]);
    expect(contactCues([hit(1, 7, "ball")], false).map((s) => s.cue)).toEqual(["impact"]);
  });
});
