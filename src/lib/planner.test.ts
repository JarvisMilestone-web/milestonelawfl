import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOME_LAYERS, LAYER_DEPTHS, STACKED_SHARE, exploreLabel, layerDepth } from "./planner";

describe("the home in four layers: stacking", () => {
  it("has one depth for each layer, with the house's own level on top", () => {
    expect(LAYER_DEPTHS.length).toBe(HOME_LAYERS.length);
    expect(layerDepth(0, false)).toBe(0);
    expect(layerDepth(0, true)).toBe(0);
  });

  it("keeps the layers in the same order whether they are spread or stacked", () => {
    for (const stacked of [false, true]) {
      const depths = HOME_LAYERS.map((_, i) => layerDepth(i, stacked));
      for (let i = 1; i < depths.length; i += 1) expect(depths[i], `${stacked} ${i}`).toBeGreaterThan(depths[i - 1]);
    }
  });

  it("draws stacked layers close together, and still apart enough to tell them from one another", () => {
    const spread = layerDepth(3, false);
    const stacked = layerDepth(3, true);
    expect(stacked).toBeCloseTo(spread * STACKED_SHARE, 6);
    expect(stacked).toBeLessThan(spread / 4);
    expect(layerDepth(1, true)).toBeGreaterThan(0.1);
  });

  it("names the next layer on its button, and comes back round to the first", () => {
    expect(exploreLabel(1)).toBe("Explore the trust");
    expect(exploreLabel(2)).toBe("Explore the recording");
    expect(exploreLabel(3)).toBe("Explore aftercare");
    expect(exploreLabel(4)).toBe("Explore the current deed");
  });

  it("offers both controls on the page, and says in words how the layers are arranged", () => {
    const view = readFileSync("src/components/HomeLayers.tsx", "utf8");
    expect(view).toContain('{stacked ? "Spread layers" : "Stack layers"}');
    expect(view).toContain("{exploreLabel(next)}");
    expect(view).toContain('stacked ? "stacked together" : "spread apart"');
    // The motion is switched off for visitors who ask for less of it.
    expect(view).toContain("motion-reduce:transition-none");
  });
});
