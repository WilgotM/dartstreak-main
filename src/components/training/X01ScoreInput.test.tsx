// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import X01ScoreInput from "@/components/training/X01ScoreInput";
import { createX01Match, DEFAULT_X01_SETTINGS } from "@/lib/x01Match";

const match = createX01Match(DEFAULT_X01_SETTINGS, "human");
const props = { match, disabled: false, canUndo: false, onDarts: vi.fn(), onBust: vi.fn(), onUndo: vi.fn(), onAdvance: vi.fn() };

beforeEach(async () => { await i18n.changeLanguage("en"); });
afterEach(cleanup);

describe("X01 score input", () => {
  it("focuses the visit score field so the player can type immediately", () => {
    render(<X01ScoreInput {...props} />);
    const input = screen.getByLabelText("Visit score");
    expect(document.activeElement).toBe(input);
  });
});
