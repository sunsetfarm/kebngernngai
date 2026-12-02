"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";
import { AlertTriangle } from "lucide-react";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <EmptyState
      icon={<AlertTriangle size={40} />}
      title="เกิดข้อผิดพลาด"
      description="ระบบขัดข้องชั่วคราว ข้อมูลของคุณยังอยู่ครบ ลองใหม่อีกครั้งได้เลย"
      action={<Button onClick={reset}>ลองใหม่</Button>}
    />
  );
}
