import type { NextConfig } from "next";

// Security headers พื้นฐาน (CSP แบบเต็มจะเพิ่มเมื่อหน้า public/Stripe นิ่งแล้ว ดู DECISIONS.md)
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // ฟอนต์ไทยสำหรับ PDF ต้องถูก bundle ไปกับ function บน Vercel
  outputFileTracingIncludes: {
    "/documents/[id]/pdf": ["./src/lib/pdf/fonts/**"],
    "/p/[token]/pdf": ["./src/lib/pdf/fonts/**"],
    "/reports/pdf": ["./src/lib/pdf/fonts/**"],
    "/opengraph-image": ["./src/lib/pdf/fonts/**"],
    "/s/[username]/opengraph-image": ["./src/lib/pdf/fonts/**"],
  },
  // หน้าร้านสาธารณะ: /@username -> /s/username (โฟลเดอร์ที่ขึ้นต้นด้วย @ เป็น parallel route ของ Next.js)
  async rewrites() {
    return [{ source: "/@:username", destination: "/s/:username" }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // ลิงก์เอกสารมี token ลับ: ห้ามส่ง URL ต่อไปเว็บอื่นทาง Referer และห้าม index
      {
        source: "/p/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
