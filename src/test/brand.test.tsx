/** The logo, favicon and wordmark stay in step with each other. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Logo, { GENIE_PATH, GENIE_VIEWBOX } from "@/components/ginie/Logo";

const root = resolve(__dirname, "../..");

describe("brand", () => {
  it("uses the same genie silhouette in the favicon as in the app", () => {
    const favicon = readFileSync(resolve(root, "public/favicon.svg"), "utf8");
    expect(favicon).toContain(`d="${GENIE_PATH}"`);
    expect(favicon).toContain(`viewBox="${GENIE_VIEWBOX}"`);
  });

  it('spells the wordmark "Ginie"', () => {
    render(<Logo />);
    expect(screen.getByText("Ginie")).toBeInTheDocument();
  });

  it("links the home-screen icon", () => {
    expect(readFileSync(resolve(root, "index.html"), "utf8")).toContain('rel="apple-touch-icon" href="/apple-touch-icon.png"');
  });
});
