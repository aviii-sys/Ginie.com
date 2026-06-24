import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { motion } from "framer-motion";
import { SERVICE_CATEGORIES } from "@/lib/categories";
import { ArrowRight, Coins } from "lucide-react";

export default function ServiceCategoryPage() {
  const navigate = useNavigate();

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        {/* Hero */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-10 text-center">
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">What do you need help with?</h1>
          <p className="mt-2 text-muted-foreground">Choose a category to get started</p>
        </motion.div>

        {/* Category Grid — Urban Company style photo cards */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICE_CATEGORIES.map((cat, i) => (
            <motion.button
              key={cat.key}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              onClick={() => cat.key === "Other" ? navigate("/post-job?category=Other") : navigate(`/services/${encodeURIComponent(cat.key)}`)}
              className="group relative overflow-hidden rounded-2xl shadow-md transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
            >
              {/* Photo */}
              <div className="relative h-48 w-full overflow-hidden">
                <img
                  src={cat.imageUrl}
                  alt={cat.label}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                  loading="lazy"
                />
                {/* Gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                {/* Content overlay */}
                <div className="absolute bottom-0 left-0 right-0 p-5">
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20 backdrop-blur-sm">
                      <cat.icon className="h-5 w-5 text-white" />
                    </div>
                    <h3 className="text-lg font-bold text-white">{cat.label}</h3>
                  </div>
                  <p className="text-sm text-white/80">{cat.description}</p>
                </div>
              </div>

              {/* Bottom bar */}
              <div className="flex items-center justify-between bg-card px-5 py-3 border-t border-border">
                <span className="text-xs font-medium text-muted-foreground">
                  {cat.subcategories.length} services
                </span>
                <div className="flex items-center gap-1 text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                  Explore <ArrowRight className="h-3 w-3" />
                </div>
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
