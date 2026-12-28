import { expect, it, vi } from "vitest";
import { GolfTextures } from "./art";

it("reuses painted textures across holes and releases them on renderer exit", () => {
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
  try {
    const textures = new GolfTextures();
    const draw = vi.fn();
    const grass = textures.paint("sky", 512, draw);
    const desert = textures.paint("desert", 512, draw);
    expect(desert).not.toBe(grass);
    expect(textures.paint("sky", 512, draw)).toBe(grass);
    expect(draw).toHaveBeenCalledTimes(2);
    const release = vi.fn();
    grass.addEventListener("dispose", release);
    desert.addEventListener("dispose", release);
    textures.dispose();
    textures.dispose();
    expect(release).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
  }
});
