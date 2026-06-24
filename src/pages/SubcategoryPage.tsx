import { useParams, useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { motion } from "framer-motion";
import { SERVICE_CATEGORIES } from "@/lib/categories";
import { ArrowLeft, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function SubcategoryPage() {
  const { categoryKey } = useParams<{ categoryKey: string }>();
  const navigate = useNavigate();
  const category = SERVICE_CATEGORIES.find(c => c.key === decodeURIComponent(categoryKey || ""));

  if (!category) {
    return (
      <DashboardLayout>
        <div className="glass-card rounded-xl p-12 text-center">
          <p className="text-muted-foreground">Category not found.</p>
          <Button variant="ghost" className="mt-4" onClick={() => navigate("/services")}>Go back</Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        {/* Back + Hero banner */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <button onClick={() => navigate("/services")} className="mb-4 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" /> All Categories
          </button>

          {/* Category hero banner with photo */}
          <div className="relative overflow-hidden rounded-2xl shadow-md">
            <div className="h-40 w-full overflow-hidden">
              <img
                src={category.imageUrl}
                alt={category.label}
                className="h-full w-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
            </div>
            <div className="absolute bottom-0 left-0 p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
                  <category.icon className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-white">{category.label}</h1>
                  <p className="text-sm text-white/80">{category.description}</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Sub-service cards with photos */}
        <div className="grid gap-5 sm:grid-cols-2">
          {category.subcategories.map((sub, i) => (
            <motion.button
              key={sub.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              onClick={() => navigate(`/post-job?category=${encodeURIComponent(category.key)}&subcategory=${encodeURIComponent(sub.name)}`)}
              className="group overflow-hidden rounded-2xl shadow-sm border border-border bg-card transition-all duration-300 hover:shadow-lg hover:-translate-y-1 text-left"
            >
              {/* Photo */}
              <div className="relative h-36 w-full overflow-hidden">
                <img
                  src={sub.imageUrl}
                  alt={sub.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                />
                {/* Credit badge overlay */}
                <div className="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-white/90 backdrop-blur-sm px-2.5 py-1 text-xs font-semibold text-primary shadow-sm">
                  <Coins className="h-3 w-3" />
                  {sub.creditRange[0]}–{sub.creditRange[1]}
                </div>
              </div>

              {/* Info */}
              <div className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <sub.icon className="h-4 w-4 text-primary" />
                  <h3 className="font-semibold text-foreground">{sub.name}</h3>
                </div>
                <p className="text-sm text-muted-foreground">{sub.description}</p>
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
