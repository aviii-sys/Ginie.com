import { Home, Wrench, GraduationCap, Monitor, Car, Sparkles, Bath, UtensilsCrossed, PackageOpen, Scale, Stethoscope, BookOpen, TrendingUp, Palette, Code, PenTool, Truck } from "lucide-react";

export interface SubService {
  name: string;
  description: string;
  creditRange: [number, number];
  icon: any;
  imageUrl: string;
}

export interface ServiceCategory {
  key: string;
  label: string;
  description: string;
  icon: any;
  gradient: string;
  imageUrl: string;
  subcategories: SubService[];
}

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    key: "Cleaning & Household",
    label: "Cleaning & Household",
    description: "Home cleaning, shifting & everyday tasks",
    icon: Home,
    gradient: "from-primary/20 to-primary/5",
    imageUrl: "https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600&h=400&fit=crop&q=80",
    subcategories: [
      { name: "Deep Cleaning", description: "Full home deep cleaning service", creditRange: [8, 15], icon: Sparkles, imageUrl: "https://images.unsplash.com/photo-1628177142898-93e36e4e3a50?w=400&h=300&fit=crop&q=80" },
      { name: "Kitchen Cleaning", description: "Kitchen deep clean & organize", creditRange: [5, 10], icon: UtensilsCrossed, imageUrl: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400&h=300&fit=crop&q=80" },
      { name: "Bathroom Cleaning", description: "Bathroom sanitization & scrub", creditRange: [4, 8], icon: Bath, imageUrl: "https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?w=400&h=300&fit=crop&q=80" },
      { name: "Moving / Shifting Help", description: "Packing, loading & shifting assistance", creditRange: [10, 20], icon: PackageOpen, imageUrl: "https://images.unsplash.com/photo-1600518464441-9154a4dea21b?w=400&h=300&fit=crop&q=80" },
    ],
  },
  {
    key: "Repairs & Maintenance",
    label: "Repairs & Maintenance",
    description: "Fix, repair & maintain your home",
    icon: Wrench,
    gradient: "from-accent/20 to-accent/5",
    imageUrl: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&h=400&fit=crop&q=80",
    subcategories: [
      { name: "Plumbing", description: "Pipe, tap & drainage repairs", creditRange: [5, 12], icon: Wrench, imageUrl: "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?w=400&h=300&fit=crop&q=80" },
      { name: "Electrical", description: "Wiring, switches & appliance fixes", creditRange: [5, 15], icon: Wrench, imageUrl: "https://images.unsplash.com/photo-1621905252507-b35492cc74b4?w=400&h=300&fit=crop&q=80" },
      { name: "Carpentry", description: "Furniture repair & assembly", creditRange: [6, 14], icon: Wrench, imageUrl: "https://images.unsplash.com/photo-1504148455328-c376907d081c?w=400&h=300&fit=crop&q=80" },
      { name: "Appliance Repair", description: "AC, fridge & washing machine service", creditRange: [8, 18], icon: Wrench, imageUrl: "https://images.unsplash.com/photo-1621460249485-4e4f92c9de5d?w=400&h=300&fit=crop&q=80" },
    ],
  },
  {
    key: "Professional Guidance",
    label: "Professional Guidance",
    description: "Expert advice from verified professionals",
    icon: GraduationCap,
    gradient: "from-primary/20 to-accent/10",
    imageUrl: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=600&h=400&fit=crop&q=80",
    subcategories: [
      { name: "Legal Advice", description: "Consult for contracts, disputes & rights", creditRange: [8, 20], icon: Scale, imageUrl: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=400&h=300&fit=crop&q=80" },
      { name: "Doctor Consultation", description: "Health queries & second opinions", creditRange: [8, 18], icon: Stethoscope, imageUrl: "https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?w=400&h=300&fit=crop&q=80" },
      { name: "Teaching", description: "Tutoring for academics & skills", creditRange: [5, 15], icon: BookOpen, imageUrl: "https://images.unsplash.com/photo-1509062522246-3755977927d7?w=400&h=300&fit=crop&q=80" },
      { name: "Career Mentorship", description: "Resume, interview & growth advice", creditRange: [6, 16], icon: TrendingUp, imageUrl: "https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=400&h=300&fit=crop&q=80" },
    ],
  },
  {
    key: "Online Services",
    label: "Online Services",
    description: "Design, code & write — all remote",
    icon: Monitor,
    gradient: "from-primary/15 to-primary/5",
    imageUrl: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=600&h=400&fit=crop&q=80",
    subcategories: [
      { name: "Design", description: "Graphics, UI/UX & branding work", creditRange: [5, 18], icon: Palette, imageUrl: "https://images.unsplash.com/photo-1561070791-2526d30994b5?w=400&h=300&fit=crop&q=80" },
      { name: "Coding", description: "Web, app & script development", creditRange: [8, 20], icon: Code, imageUrl: "https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=400&h=300&fit=crop&q=80" },
      { name: "Writing", description: "Content, copywriting & editing", creditRange: [4, 14], icon: PenTool, imageUrl: "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=400&h=300&fit=crop&q=80" },
    ],
  },
  {
    key: "Ride / Pickup / Delivery",
    label: "Ride / Pickup / Delivery",
    description: "Local errands, pickups & drop-offs",
    icon: Car,
    gradient: "from-accent/15 to-accent/5",
    imageUrl: "/assets/category-pickup-delivery.jpg",
    subcategories: [
      { name: "Pickup & Drop", description: "Collect & deliver items locally", creditRange: [3, 10], icon: Truck, imageUrl: "/assets/category-pickup-delivery.jpg" },
      { name: "Ride Sharing", description: "Share rides for local commutes", creditRange: [3, 8], icon: Car, imageUrl: "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=400&h=300&fit=crop&q=80" },
    ],
  },
  {
    key: "Other",
    label: "Other Services",
    description: "Request help for any service not listed above",
    icon: Sparkles,
    gradient: "from-muted/20 to-muted/5",
    imageUrl: "/assets/category-other-services.jpg",
    subcategories: [],
  },
];
// Legacy compat
export const JOB_CATEGORIES: Record<string, string[]> = Object.fromEntries(
  SERVICE_CATEGORIES.map(c => [c.key, c.subcategories.map(s => s.name)])
);

export const URGENCY_OPTIONS = [
  { value: "low", label: "Low", color: "text-muted-foreground" },
  { value: "normal", label: "Normal", color: "text-foreground" },
  { value: "high", label: "High", color: "text-accent" },
  { value: "urgent", label: "Urgent", color: "text-destructive" },
] as const;
