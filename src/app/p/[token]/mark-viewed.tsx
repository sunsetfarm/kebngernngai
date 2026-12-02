"use client";

import { useEffect } from "react";
import { markViewed } from "./actions";

/** บันทึกว่าลูกค้าเปิดดูแล้ว (รันเฉพาะใน browser จริง ไม่นับบอทพรีวิวลิงก์) */
export function MarkViewed({ token }: { token: string }) {
  useEffect(() => {
    void markViewed(token);
  }, [token]);
  return null;
}
