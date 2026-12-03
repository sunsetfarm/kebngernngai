import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { safeNextPath } from "@/lib/safe-redirect";
import { CustomerForm } from "../customer-form";

export const metadata: Metadata = { title: "เพิ่มลูกค้า" };

async function Form({ searchParams }: { searchParams: PageProps<"/customers/new">["searchParams"] }) {
  await requireOnboardedBusiness();
  const sp = await searchParams;
  const returnTo = typeof sp.returnTo === "string" ? safeNextPath(sp.returnTo, "") : "";
  return <CustomerForm returnTo={returnTo || undefined} />;
}

export default function NewCustomerPage({ searchParams }: PageProps<"/customers/new">) {
  return (
    <div className="space-y-5">
      <PageHeader title="เพิ่มลูกค้า" back={{ href: "/customers", label: "ลูกค้า" }} />
      <Card>
        <Suspense fallback={<PageSkeleton />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </Card>
    </div>
  );
}
