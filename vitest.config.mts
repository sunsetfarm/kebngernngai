import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // โมดูลฝั่ง server ใช้ import "server-only" ซึ่งใช้ได้เฉพาะใน Next.js: ใน test แทนด้วยไฟล์ว่าง
    alias: { "server-only": new URL("./tests/server-only-stub.ts", import.meta.url).pathname },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"],
    // RLS test ต้องมีฐานข้อมูล Supabase ในเครื่อง รันแยกด้วย npm run test:rls
    exclude: ["tests/rls/**", "e2e/**", "node_modules/**"],
  },
});
