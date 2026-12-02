import { Wallet } from "lucide-react";
import { APP_NAME } from "@/config/app";

export function AppLogo({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold text-primary ${size === "lg" ? "text-2xl" : "text-lg"}`}>
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground">
        <Wallet aria-hidden size={20} />
      </span>
      {APP_NAME}
    </span>
  );
}
