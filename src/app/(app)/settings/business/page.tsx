import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { BusinessForm } from "./business-form";

export const metadata: Metadata = { title: "ข้อมูลร้าน" };

async function Form() {
  const { business } = await requireOnboardedBusiness();
  return <BusinessForm business={business} />;
}

export default function BusinessSettingsPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="ข้อมูลร้าน" back={{ href: "/settings", label: "ตั้งค่า" }} />
      <Card>
        <Suspense fallback={<PageSkeleton />}>
          <Form />
        </Suspense>
      </Card>
    </div>
  );
}
