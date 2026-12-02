import { SearchX } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-md flex-1 items-center px-5 py-10">
      <EmptyState
        icon={<SearchX size={40} />}
        title="ไม่พบหน้านี้"
        description="ลิงก์อาจผิดหรือถูกปิดไปแล้ว"
        action={<ButtonLink href="/">กลับหน้าแรก</ButtonLink>}
      />
    </main>
  );
}
