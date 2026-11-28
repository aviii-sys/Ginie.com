/**
 * Guards the photo library: every rendition the site can request exists on
 * disk (no broken images), every photo is credited, nothing hotlinks a remote
 * image host, and the CSP no longer needs to allow one.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PHOTOS, PHOTO_SLUGS, photoUrl } from "@/lib/photos";
import { SERVICE_CATEGORIES } from "@/lib/categories";

const root = resolve(__dirname, "../..");
const publicDir = join(root, "public");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "test" ? [] : sourceFiles(path);
    return /\.(ts|tsx|css)$/.test(name) ? [path] : [];
  });
}

describe("photo library", () => {
  it("has every rendition on disk", () => {
    for (const slug of PHOTO_SLUGS) {
      for (const width of PHOTOS[slug].widths) {
        expect(existsSync(join(publicDir, photoUrl(slug, width))), `${slug} @ ${width}w`).toBe(true);
      }
    }
  });

  it("credits every photo and describes it", () => {
    for (const slug of PHOTO_SLUGS) {
      const photo = PHOTOS[slug];
      expect(photo.alt.length, `${slug} alt`).toBeGreaterThan(10);
      expect(photo.credit.photographer, `${slug} photographer`).toBeTruthy();
      expect(photo.credit.unsplashId, `${slug} Unsplash id`).toMatch(/^[A-Za-z0-9_-]{11}$/);
    }
  });

  it("gives every category a photo from the library", () => {
    for (const category of SERVICE_CATEGORIES) expect(PHOTOS[category.photo], category.key).toBeTruthy();
  });

  it("does not hotlink remote images", () => {
    for (const file of sourceFiles(join(root, "src"))) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/https:\/\/images\.unsplash\.com/);
    }
    expect(readFileSync(join(root, "vercel.json"), "utf8")).not.toContain("images.unsplash.com");
  });
});
