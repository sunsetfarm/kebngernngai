import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"],
    // RLS test ต้องมีฐานข้อมูล Supabase ในเครื่อง รันแยกด้วย npm run test:rls
    exclude: ["tests/rls/**", "e2e/**", "node_modules/**"],
  },
});
