// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import i18n from "@/i18n";
import X01CheckoutGuide from "@/components/training/X01CheckoutGuide";
import { createX01Match, DEFAULT_X01_SETTINGS } from "@/lib/x01Match";

const withSide = (remaining: number, opened = true, inRule = DEFAULT_X01_SETTINGS.inRule) => {
  const match = createX01Match({ ...DEFAULT_X01_SETTINGS, inRule }, "human");
  return { ...match, players: { ...match.players, human: { ...match.players.human, remaining, opened } } };
};

beforeEach(async () => { await i18n.changeLanguage("en"); });
afterEach(cleanup);

describe("X01 checkout guide", () => {
  it("shows the finish route and remaining score", () => {
    render(<X01CheckoutGuide match={withSide(40)} />);
    expect(screen.getByText("Checkout")).toBeTruthy();
    expect(screen.getByText("D20")).toBeTruthy();
    expect(screen.getAllByText("40")).toHaveLength(2);
  });
  it("shows darts left when there is no finish", () => {
    render(<X01CheckoutGuide match={withSide(471)} />);
    expect(screen.getByText("No checkout")).toBeTruthy();
    expect(screen.getByText("3 darts left")).toBeTruthy();
  });
  it("reminds the player to open when the entry rule requires it", () => {
    render(<X01CheckoutGuide match={withSide(501, false, "double")} />);
    expect(screen.getByText("Entry needed: Double in")).toBeTruthy();
  });
});
