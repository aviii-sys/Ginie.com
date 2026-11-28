import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// Tag error reports with the deployed commit (shown on the admin Health tab).
// Vercel and Render each expose the commit SHA under their own name.
const deployedCommit = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.RENDER_GIT_COMMIT;
if (!process.env.VITE_APP_RELEASE && deployedCommit) {
  process.env.VITE_APP_RELEASE = deployedCommit.slice(0, 7);
}

// https://vitejs.dev/config/
export default defineConfig(() => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime"],
  },
  build: {
    rollupOptions: {
      output: {
        // Long-lived vendor chunks: app deploys don't invalidate them.
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          supabase: ["@supabase/supabase-js"],
          query: ["@tanstack/react-query"],
        },
      },
    },
  },
}));
