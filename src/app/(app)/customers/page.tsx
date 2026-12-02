import type { Metadata } from "next";
import { Suspense } from "react";
import { Users } from "lucide-react";
import { EmptyState, PageSkeleton } from "@/components/ui/card";
import { requireOnboardedBusiness } from "@/lib/auth";

export const metadata: Metadata = { title: "ลูกค้า" };

// หน้านี้จะทำเต็มในเฟส 2
async function Content() {
  await requireOnboardedBusiness();
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">ลูกค้า</h1>
      <EmptyState icon={<Users size={40} />} title="เร็วๆ นี้" description="เพิ่มรายชื่อลูกค้า เบอร์ และ LINE ID ไว้ใช้ออกเอกสารได้เร็วขึ้น" />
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
