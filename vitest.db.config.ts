import { defineConfig } from "vitest/config";

// Database security tests. Run with `npm run test:db`, which starts a local
// Postgres, applies every migration, and sets GINIE_DB_TESTS=1.
export default defineConfig({
  test: {
    environment: "node",
    include: ["supabase/tests/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
