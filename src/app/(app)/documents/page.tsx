import type { Metadata } from "next";
import { Suspense } from "react";
import { FileText } from "lucide-react";
import { EmptyState, PageSkeleton } from "@/components/ui/card";
import { requireOnboardedBusiness } from "@/lib/auth";

export const metadata: Metadata = { title: "เอกสาร" };

// หน้านี้จะทำเต็มในเฟส 2
async function Content() {
  await requireOnboardedBusiness();
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">เอกสาร</h1>
      <EmptyState icon={<FileText size={40} />} title="เร็วๆ นี้" description="ใบเสนอราคา ใบแจ้งหนี้ และใบเสร็จทั้งหมดของคุณจะอยู่ที่นี่" />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
