import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { motion } from "framer-motion";
import { HandHelping, Search, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ModeSelect() {
  const { setMode, signOut, profile } = useAuth();
  const navigate = useNavigate();

  const handleSelect = (mode: "help_seeker" | "helper") => {
    setMode(mode);
    navigate("/dashboard");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4" style={{ background: "var(--gradient-hero)" }}>
      <div className="absolute right-4 top-4">
        <Button variant="ghost" size="sm" onClick={signOut} className="text-muted-foreground hover:text-foreground">
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-10 text-center"
      >
        <img src="/assets/logo.png" alt="GINIE" className="mx-auto mb-4 h-14 w-14 object-contain" />
        <h1 className="brand-name mb-2 text-4xl md:text-5xl">
          GINIE
        </h1>
        <p className="text-base text-foreground mb-1">
          Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}!
        </p>
        <p className="text-lg text-muted-foreground">How would you like to continue today?</p>
      </motion.div>

      <div className="grid w-full max-w-3xl grid-cols-1 gap-6 md:grid-cols-2">
        {[
          {
            mode: "help_seeker" as const,
            icon: Search,
            title: "I Want Help",
            description: "Find skilled helpers for your tasks and projects",
            imageUrl: "https://images.unsplash.com/photo-1521791136064-7986c2920216?w=600&h=400&fit=crop&q=80",
          },
          {
            mode: "helper" as const,
            icon: HandHelping,
            title: "I Want to Help",
            description: "Offer your skills and earn credits helping others",
            imageUrl: "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=600&h=400&fit=crop&q=80",
          },
        ].map((card, i) => (
          <motion.button
            key={card.mode}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + i * 0.15 }}
            whileHover={{ scale: 1.02, y: -4 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleSelect(card.mode)}
            className="group relative overflow-hidden rounded-2xl shadow-md transition-shadow hover:shadow-xl"
          >
            {/* Photo */}
            <div className="relative h-48 w-full overflow-hidden">
              <img
                src={card.imageUrl}
                alt={card.title}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 text-left">
                <div className="mb-2 flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
                    <card.icon className="h-5 w-5 text-white" />
                  </div>
                  <h2 className="text-xl font-bold text-white">{card.title}</h2>
                </div>
                <p className="text-sm text-white/80">{card.description}</p>
              </div>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
