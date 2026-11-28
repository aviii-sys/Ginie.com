import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Boxes,
  Brush,
  Calculator,
  Carrot,
  ClipboardList,
  Dog,
  Drill,
  Flower2,
  GraduationCap,
  Hammer,
  HandHeart,
  HeartHandshake,
  Home,
  Languages,
  Laptop,
  Leaf,
  Lightbulb,
  Mail,
  Music,
  PackageOpen,
  PawPrint,
  Pill,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Sprout,
  Stethoscope,
  Truck,
  UtensilsCrossed,
  Users,
  Wifi,
  Wrench,
} from "lucide-react";
import type { PhotoSlug } from "./photos";

export interface SubService {
  name: string;
  description: string;
  /** A fair range of credits for this kind of help (posts allow 1 to 20). */
  creditRange: [number, number];
  icon: LucideIcon;
}

export interface ServiceCategory {
  /** Stored on jobs.category. Never rename a key without adding the old one to legacyKeys. */
  key: string;
  label: string;
  /** One line for cards. */
  description: string;
  /** A longer, warmer line for the category page. */
  intro: string;
  icon: LucideIcon;
  /** Illustrative photo for discovery surfaces. Never used on job cards. */
  photo: PhotoSlug;
  /** Earlier category names that mean the same thing, so older jobs still match. */
  legacyKeys: string[];
  subcategories: SubService[];
}

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    key: "Home Help",
    label: "Home Help",
    description: "Cooking, cleaning and an extra pair of hands at home",
    intro: "The everyday jobs that go faster with two: a meal for a busy week, a deep clean before guests, a cupboard that finally gets sorted.",
    icon: Home,
    photo: "cooking-together",
    legacyKeys: ["Cleaning & Household"],
    subcategories: [
      { name: "Cleaning", description: "A tidy-up or a proper deep clean", creditRange: [4, 12], icon: Sparkles },
      { name: "Cooking & meal prep", description: "Cook together or prepare meals for the week", creditRange: [3, 10], icon: UtensilsCrossed },
      { name: "Laundry & ironing", description: "Washing, folding and ironing", creditRange: [2, 6], icon: Shirt },
      { name: "Organising", description: "Cupboards, shelves and storage, sorted", creditRange: [3, 10], icon: ClipboardList },
    ],
  },
  {
    key: "Moving & Lifting",
    label: "Moving & Lifting",
    description: "Boxes, furniture and moving day muscle",
    intro: "Moving house, rearranging a room, or getting a heavy parcel up three floors. Many hands make light work.",
    icon: PackageOpen,
    photo: "moving-boxes",
    legacyKeys: [],
    subcategories: [
      { name: "Moving house", description: "Packing, loading and carrying on the day", creditRange: [8, 20], icon: Truck },
      { name: "Furniture lifting", description: "Shift a sofa, bed or wardrobe", creditRange: [3, 10], icon: Boxes },
      { name: "Packing & unpacking", description: "Wrap, box, label and unpack", creditRange: [4, 12], icon: PackageOpen },
    ],
  },
  {
    key: "Gardening",
    label: "Gardening",
    description: "Plants, balconies and green spaces",
    intro: "Watering while you're away, a balcony garden from scratch, or an afternoon of weeding with someone who knows their plants.",
    icon: Flower2,
    photo: "garden-friends",
    legacyKeys: [],
    subcategories: [
      { name: "Watering & plant care", description: "Keep plants happy while you're away", creditRange: [1, 5], icon: Leaf },
      { name: "Planting", description: "Pots, beds and seedlings", creditRange: [3, 10], icon: Sprout },
      { name: "Weeding & tidying", description: "Clear, prune and tidy a garden", creditRange: [3, 10], icon: Flower2 },
      { name: "Balcony gardens", description: "Plan and set up a small green space", creditRange: [4, 12], icon: Flower2 },
    ],
  },
  {
    key: "Learning & Tutoring",
    label: "Learning & Tutoring",
    description: "Homework help, languages and new skills",
    intro: "An hour of maths before an exam, conversation practice in a new language, or learning a family recipe from someone who's made it for years.",
    icon: GraduationCap,
    photo: "baking-lesson",
    legacyKeys: ["Professional Guidance"],
    subcategories: [
      { name: "School tutoring", description: "Homework and exam preparation", creditRange: [4, 15], icon: Calculator },
      { name: "Languages", description: "Practice speaking and writing", creditRange: [3, 12], icon: Languages },
      { name: "Music", description: "First lessons and practice partners", creditRange: [4, 15], icon: Music },
      { name: "Cooking & crafts", description: "Learn a recipe, a stitch or a skill", creditRange: [3, 12], icon: Brush },
      { name: "Advice & mentoring", description: "CVs, interviews and next steps", creditRange: [4, 15], icon: Lightbulb },
    ],
  },
  {
    key: "Errands",
    label: "Errands",
    description: "Groceries, pickups and the little runs",
    intro: "Groceries when you're unwell, a parcel to collect, medicine from the pharmacy. Small trips that mean a lot.",
    icon: ShoppingBasket,
    photo: "market-errand",
    legacyKeys: ["Ride / Pickup / Delivery"],
    subcategories: [
      { name: "Grocery runs", description: "Pick up the shopping", creditRange: [2, 6], icon: Carrot },
      { name: "Pickups & drop-offs", description: "Collect or deliver something locally", creditRange: [2, 8], icon: Truck },
      { name: "Pharmacy", description: "Collect prescriptions and essentials", creditRange: [2, 5], icon: Pill },
      { name: "Post & paperwork", description: "Send a parcel, queue for a form", creditRange: [2, 6], icon: Mail },
    ],
  },
  {
    key: "Technology Help",
    label: "Technology Help",
    description: "Phones, computers, Wi-Fi and online forms",
    intro: "Setting up a new phone, video-calling the grandchildren, filling in an online form. Patient help from someone who gets it.",
    icon: Smartphone,
    photo: "tablet-help",
    legacyKeys: ["Online Services"],
    subcategories: [
      { name: "Phone & app setup", description: "New phones, apps and accounts", creditRange: [2, 8], icon: Smartphone },
      { name: "Computer help", description: "Fixes, updates and how-tos", creditRange: [3, 10], icon: Laptop },
      { name: "Wi-Fi & devices", description: "Routers, TVs and smart devices", creditRange: [3, 10], icon: Wifi },
      { name: "Online forms", description: "Bookings, bills and applications", creditRange: [2, 6], icon: ClipboardList },
    ],
  },
  {
    key: "Pet Care",
    label: "Pet Care",
    description: "Walks, feeding visits and pet sitting",
    intro: "A walk on a long workday, feeding visits while you travel, or a calm companion for the trip to the vet.",
    icon: PawPrint,
    photo: "dog-walk",
    legacyKeys: [],
    subcategories: [
      { name: "Dog walking", description: "A walk around the block or the park", creditRange: [1, 5], icon: Dog },
      { name: "Pet sitting", description: "Look after a pet at home", creditRange: [4, 15], icon: PawPrint },
      { name: "Feeding visits", description: "Pop in to feed and check on pets", creditRange: [1, 5], icon: HandHeart },
      { name: "Vet trips", description: "Come along to the vet", creditRange: [2, 8], icon: Stethoscope },
    ],
  },
  {
    key: "Repairs",
    label: "Repairs",
    description: "Fixes, assembly and small jobs around the house",
    intro: "A wobbly shelf, a dripping tap, flat-pack furniture in forty pieces. Neighbours who are handy with tools.",
    icon: Wrench,
    photo: "carpenter-mumbai",
    legacyKeys: ["Repairs & Maintenance"],
    subcategories: [
      { name: "Furniture assembly", description: "Build or fix furniture", creditRange: [3, 12], icon: Hammer },
      { name: "Small carpentry", description: "Shelves, hinges, doors and frames", creditRange: [4, 14], icon: Drill },
      { name: "Plumbing fixes", description: "Taps, leaks and blocked drains", creditRange: [4, 12], icon: Wrench },
      { name: "Electrical fixes", description: "Switches, lights and fittings", creditRange: [4, 14], icon: Lightbulb },
    ],
  },
  {
    key: "Everyday Assistance",
    label: "Everyday Assistance",
    description: "Company, check-ins and a helping hand",
    intro: "A friendly visit, help reading a letter, someone to come along to an appointment. Sometimes the help is simply being there.",
    icon: HeartHandshake,
    photo: "neighbour-visit",
    legacyKeys: [],
    subcategories: [
      { name: "Company & check-ins", description: "A visit, a chat, a cup of tea", creditRange: [1, 5], icon: Users },
      { name: "Reading & letters", description: "Read, write or explain a document", creditRange: [1, 5], icon: BookOpen },
      { name: "Appointments", description: "Come along to an appointment", creditRange: [2, 8], icon: Stethoscope },
      { name: "Help for elders", description: "Small daily tasks for older neighbours", creditRange: [2, 10], icon: HandHeart },
    ],
  },
  {
    key: "Other",
    label: "Something else",
    description: "Describe anything you need a hand with",
    intro: "If it isn't listed, ask anyway. Neighbours often have the exact skill you're looking for.",
    icon: Sparkles,
    photo: "balcony-flowers",
    legacyKeys: [],
    subcategories: [],
  },
];

/** The nine named categories, without the catch-all. */
export const NAMED_CATEGORIES = SERVICE_CATEGORIES.filter((c) => c.key !== "Other");

/**
 * Finds the category a stored jobs.category value belongs to, including older
 * category names and the "Other: <niche>" form.
 */
export function findCategory(value: string | null | undefined): ServiceCategory | undefined {
  if (!value) return undefined;
  const v = value.trim();
  if (v === "Other" || v.startsWith("Other:")) return SERVICE_CATEGORIES.find((c) => c.key === "Other");
  const lower = v.toLowerCase();
  return SERVICE_CATEGORIES.find(
    (c) => c.key.toLowerCase() === lower || c.label.toLowerCase() === lower || c.legacyKeys.some((k) => k.toLowerCase() === lower),
  );
}

/** Every stored value that should match a category filter. */
export function categoryFilterValues(key: string): string[] {
  const category = SERVICE_CATEGORIES.find((c) => c.key === key);
  return category ? [category.key, ...category.legacyKeys] : [key];
}

// Legacy compat
export const JOB_CATEGORIES: Record<string, string[]> = Object.fromEntries(
  SERVICE_CATEGORIES.map((c) => [c.key, c.subcategories.map((s) => s.name)]),
);

export const URGENCY_OPTIONS = [
  { value: "low", label: "Low", color: "text-muted-foreground" },
  { value: "normal", label: "Normal", color: "text-foreground" },
  { value: "high", label: "High", color: "text-accent" },
  { value: "urgent", label: "Urgent", color: "text-destructive" },
] as const;
