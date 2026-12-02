import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // โมดูลฝั่ง server ใช้ import "server-only" ซึ่งใช้ได้เฉพาะใน Next.js: ใน test แทนด้วยไฟล์ว่าง
    alias: { "server-only": new URL("./tests/server-only-stub.ts", import.meta.url).pathname },
  },
  test: {
    environment: "node",
    // โหลด .env.local (เช่น SUPABASE_SECRET_KEY ของ Supabase ในเครื่อง)
    env: loadEnv("test", process.cwd(), ""),
    include: ["tests/rls/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
