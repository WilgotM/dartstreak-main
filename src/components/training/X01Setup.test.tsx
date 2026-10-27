// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import X01Setup from "@/components/training/X01Setup";
import { DEFAULT_X01_SETTINGS } from "@/lib/x01Match";

beforeEach(async () => {
  await i18n.changeLanguage("en");
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as typeof ResizeObserver;
});
afterEach(cleanup);

describe("X01 setup caller", () => {
  it("selects the Russ Bray caller by default", () => {
    render(<X01Setup settings={DEFAULT_X01_SETTINGS} onChange={vi.fn()} onStart={vi.fn()} playerName="" onNameChange={vi.fn()} />);
    expect(screen.getByText("Caller")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Caller" }).textContent).toBe("Russ Bray");
  });
});
