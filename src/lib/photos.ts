/**
 * Ginie's photography library.
 *
 * Every photo is a real photograph from Unsplash, used under the Unsplash
 * License (free to use, no permission needed; credit given anyway on /credits).
 * Files live in public/photos as <slug>-<width>.webp and are generated from the
 * originals at the widths listed below. None of these photos show Ginie
 * members or real Ginie jobs: they illustrate the kinds of help people
 * exchange, and the site says so wherever they appear.
 *
 * Never use these for a job card. A job shows only the images its poster
 * uploaded, or a designed category composition when there are none.
 */

export interface PhotoCredit {
  photographer: string;
  /** Unsplash photo id: https://unsplash.com/photos/<id> */
  unsplashId: string;
}

export interface Photo {
  alt: string;
  /** Intrinsic size of the 960 px rendition, for aspect ratio and layout. */
  width: number;
  height: number;
  /** Rendered widths available on disk. */
  widths: readonly number[];
  /** Average colour, shown while the image loads. */
  color: string;
  /** Default focal point for object-position when the photo is cropped. */
  focus?: string;
  credit: PhotoCredit;
  /** Where the photo was taken, when the photographer says so. */
  place?: string;
}

const STD = [480, 960, 1600] as const;
/** Portrait photos only ever render in narrow frames; skip the heavy 1600 px file. */
const TALL = [480, 960] as const;
const WIDE = [480, 960, 1600, 2400] as const;

export const PHOTOS = {
  "hero-doorway": {
    alt: "A woman opens her front door to two smiling neighbours",
    width: 960, height: 640, widths: WIDE, color: "#77726a", focus: "58% 45%",
    credit: { photographer: "Land O'Lakes, Inc.", unsplashId: "MdcJY5doCTo" },
  },
  "planting-hands": {
    alt: "Hands planting seedlings in a raised garden bed",
    width: 960, height: 1440, widths: TALL, color: "#4b4b43", focus: "60% 55%",
    credit: { photographer: "Jonathan Kemper", unsplashId: "VTXw4_5SsNA" },
  },
  "cooking-together": {
    alt: "A young woman and a girl cooking together in a home kitchen",
    width: 960, height: 540, widths: STD, color: "#949698", focus: "62% 50%",
    credit: { photographer: "Vitaly Gariev", unsplashId: "_wdmLo3jNgY" },
  },
  "moving-boxes": {
    alt: "A woman carries a crate of plants through a doorway while a man follows with a box",
    width: 960, height: 540, widths: STD, color: "#97aeb0", focus: "58% 50%",
    credit: { photographer: "Vitaly Gariev", unsplashId: "KqqKF9lDg8Q" },
  },
  "carpenter-mumbai": {
    alt: "A carpenter assembling a wooden cabinet on a street in Mumbai",
    width: 960, height: 640, widths: STD, color: "#69605f", focus: "62% 50%",
    credit: { photographer: "atelierbyvineeth", unsplashId: "E7mOpMrxUdc" },
    place: "Mumbai",
  },
  "garden-friends": {
    alt: "Two older women tending blooming peonies in a garden",
    width: 960, height: 640, widths: STD, color: "#898873", focus: "55% 50%",
    credit: { photographer: "Land O'Lakes, Inc.", unsplashId: "7BXmH9YzNAI" },
  },
  "market-errand": {
    alt: "Two men choosing squash at a market stall",
    width: 960, height: 641, widths: STD, color: "#8a7e66", focus: "45% 45%",
    credit: { photographer: "Land O'Lakes, Inc.", unsplashId: "BlXa_riHlp4" },
  },
  "baking-lesson": {
    alt: "An older woman teaching a child to roll out dough in the kitchen",
    width: 960, height: 540, widths: STD, color: "#9b9a88", focus: "50% 50%",
    credit: { photographer: "Vitaly Gariev", unsplashId: "333AKmbzJnw" },
  },
  "tablet-help": {
    alt: "An older man and a boy looking at a tablet together on a sofa",
    width: 960, height: 540, widths: STD, color: "#7b786e", focus: "68% 50%",
    credit: { photographer: "Vitaly Gariev", unsplashId: "EgYDlNSgmsg" },
  },
  "dog-walk": {
    alt: "Someone walking a small dog along a quiet street",
    width: 960, height: 540, widths: STD, color: "#8a878c", focus: "58% 60%",
    credit: { photographer: "Mathias Reding", unsplashId: "RAZADdmRIno" },
  },
  "neighbour-visit": {
    alt: "An older man in a cap smiling as he talks with a visitor at home",
    width: 960, height: 640, widths: STD, color: "#a78071", focus: "40% 40%",
    credit: { photographer: "Land O'Lakes, Inc.", unsplashId: "ydAyN8eRIDw" },
  },
  "balcony-flowers": {
    alt: "Bougainvillea spilling over the balconies of a pink apartment building",
    width: 960, height: 1707, widths: TALL, color: "#c2a285", focus: "50% 35%",
    credit: { photographer: "Siyam Ensari", unsplashId: "P6viKyt-j7Y" },
  },
  "phone-laugh": {
    alt: "Two friends laughing at something on a phone",
    width: 960, height: 641, widths: STD, color: "#938b7c", focus: "50% 40%",
    credit: { photographer: "Karthik Balakrishnan", unsplashId: "Y4zNMW3pQAs" },
  },
  "friends-talking": {
    alt: "Two young men sitting outdoors, deep in a friendly conversation",
    width: 960, height: 1440, widths: TALL, color: "#8f917b", focus: "50% 40%",
    credit: { photographer: "MOHAMMED ASHIF P P", unsplashId: "mIGMzFXZnOo" },
  },
  "shed-sharing": {
    alt: "A woman hands something to a child outside a garden shed",
    width: 960, height: 640, widths: STD, color: "#50553c", focus: "40% 60%",
    credit: { photographer: "Land O'Lakes, Inc.", unsplashId: "yPBP2u24rMs" },
  },
  "watering-plants": {
    alt: "A grandfather and a child watering plants in the garden",
    width: 960, height: 720, widths: STD, color: "#5f593f", focus: "45% 45%",
    credit: { photographer: "OPPO Find X5 Pro", unsplashId: "Nc-hc5g5yhw" },
  },
  "family-gathering": {
    alt: "A family in festive clothes sharing a moment with their toddler at home",
    width: 960, height: 591, widths: WIDE, color: "#b99270", focus: "45% 50%",
    credit: { photographer: "CR", unsplashId: "LvelDKbCeZg" },
  },
  "bench-friends": {
    alt: "Four older friends sitting together on a stone bench in the city",
    width: 960, height: 853, widths: STD, color: "#6e615b", focus: "50% 60%",
    credit: { photographer: "Beth Macdonald", unsplashId: "cAZKcDUEf1k" },
  },
  "pune-rooftops": {
    alt: "People standing on an apartment rooftop in Pune",
    width: 960, height: 1280, widths: TALL, color: "#a7938b", focus: "50% 45%",
    credit: { photographer: "Mohnish Landge", unsplashId: "3BmFDnm3Wt0" },
    place: "Pune",
  },
  "sikkim-street": {
    alt: "A busy pedestrian street at dusk in Sikkim",
    width: 960, height: 640, widths: WIDE, color: "#3b3d4c", focus: "50% 55%",
    credit: { photographer: "POOJAN THANEKAR", unsplashId: "x4aPVzeGqQQ" },
    place: "Sikkim",
  },
} as const satisfies Record<string, Photo>;

export type PhotoSlug = keyof typeof PHOTOS;

export function photoUrl(slug: PhotoSlug, width: number): string {
  return `/photos/${slug}-${width}.webp`;
}

export function photoSrcSet(slug: PhotoSlug): string {
  return PHOTOS[slug].widths.map((w) => `${photoUrl(slug, w)} ${w}w`).join(", ");
}

export function unsplashUrl(slug: PhotoSlug): string {
  return `https://unsplash.com/photos/${PHOTOS[slug].credit.unsplashId}`;
}

export const PHOTO_SLUGS = Object.keys(PHOTOS) as PhotoSlug[];
