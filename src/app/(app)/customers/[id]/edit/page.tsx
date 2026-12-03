import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card, PageSkeleton } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getCustomer } from "@/lib/data/customers";
import { uuidSchema } from "@/lib/validation/common";
import { CustomerForm } from "../../customer-form";
import { DeleteCustomer } from "../../delete-customer";

export const metadata: Metadata = { title: "แก้ไขลูกค้า" };

async function Form({ params }: { params: PageProps<"/customers/[id]/edit">["params"] }) {
  await requireOnboardedBusiness();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const customer = await getCustomer(id);
  if (!customer) notFound();
  return (
    <div className="space-y-5">
      <PageHeader title="แก้ไขลูกค้า" back={{ href: `/customers/${id}`, label: customer.name }} />
      <Card>
        <CustomerForm customer={customer} />
      </Card>
      <DeleteCustomer id={customer.id} name={customer.name} />
    </div>
  );
}

export default function EditCustomerPage({ params }: PageProps<"/customers/[id]/edit">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Form params={params} />
    </Suspense>
  );
}
