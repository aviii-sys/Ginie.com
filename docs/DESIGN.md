# Ginie design system

How the site looks, and the rules that keep it honest. Tokens live in
`src/index.css` and `tailwind.config.ts`.

## Identity

- **Palette:** canvas `#F7F5FA`, plum `#493568`, ink `#302442`,
  lavender `#EAE3F3`, lilac `#D5C8E5`, dusty `#8B78A8`, mist `#746A7D`,
  white, line `#EAE5EF`. Errors use wine `#A23B4F`.
  No green, lime, neon or cyan anywhere, including in illustrations.
- **Type:**
  - Fraunces (serif) for editorial display headlines: `.display-1`, `.display-2` and `.display-3`. Wrap a phrase in `<em>` for the plum italic accent.
  - DM Sans for interface headings.
  - Inter for body text. `.lede` is the paragraph under a display headline.
  - Member and admin pages stay mostly sans, using a serif only for page-level greetings.
- **Layout:**
  - `.page-wide` (1320 px) is for the shell and the photo-led public sections.
  - `.page-container` (1152 px) is for dense content.
  - Photo frames use 20–36 px radii and `shadow-photo`.
- **Motion:**
  - `Reveal` fades sections up as they scroll in. Content is visible by default and only hidden when it can be revealed.
  - Photos zoom slowly on hover (`zoom`).
  - Everything respects `prefers-reduced-motion`.

## Photography

All photos are real photographs from Unsplash, used under the
[Unsplash License](https://unsplash.com/license). They are listed with credits
in `src/lib/photos.ts` and shown on `/credits`. Rules:

1. **Illustrative only.** Library photos show the *kinds* of help people
   exchange. They are never presented as Ginie members, real requests or
   community activity. Photo-heavy sections carry a small "Photos are
   illustrative" note, and the footer links to the credits.
2. **Never on a job.** A job card or job page shows only the images its poster
   uploaded (stored in `job-images/<poster_id>/` and validated by `post_job`).
   With no uploads, it shows `CategoryArt`, a designed composition that cannot
   be mistaken for a photo.
3. **No AI-generated images** and no corporate stock poses. Check the photographer
   and the licence line on the Unsplash page before adding a photo.
4. **Served locally.** Nothing hotlinks a remote image host, and the CSP
   `img-src` doesn't allow one. `src/test/photos.test.ts` checks this and that
   every rendition exists.

### Adding a photo

1. Find it on unsplash.com. Confirm "Free to use under the Unsplash License"
   and that it isn't AI-generated.
2. Get its CDN base URL. The official download link
   `https://unsplash.com/photos/<id>/download` redirects to
   `https://images.unsplash.com/photo-…`.
3. Generate WebP renditions into `public/photos/<slug>-<width>.webp`:

   ```bash
   for w in 480 960 1600; do
     curl -sL -o "public/photos/<slug>-$w.webp" "<cdn base>?w=$w&q=60&fm=webp&fit=max"
   done
   ```

   Portrait photos only need 480 and 960. Hero-size landscapes add 2400.
4. Add an entry to `PHOTOS` in `src/lib/photos.ts`. It needs:
   - honest alt text;
   - the size of the 960 rendition;
   - the average colour, used as the placeholder;
   - a focal point;
   - the photographer and the Unsplash id;
   - a place, if the photographer names one.
5. Use it through `<Photo slug=… sizes=… />`. Give it `priority` only for an
   above-the-fold hero. Use `decorative` when nearby text already says what it
   shows.

## Categories

`src/lib/categories.ts` defines the nine categories and the "Something else"
catch-all. Each has a photo (for discovery surfaces only), an icon,
subcategories and suggested credit ranges.

`jobs.category` is free text. When a category is renamed, add the old name to
`legacyKeys`. That keeps older jobs matching filters and showing the new label
(see `findCategory` and `categoryFilterValues`).
