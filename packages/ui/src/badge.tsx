import * as React from "react";
import { cn } from "./cn";

export function Badge({
  className,
  tone = "neutral",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
}) {
  const tones = {
    neutral: "bg-[var(--surface-sunken)] text-[var(--ink-muted)] border-[var(--border)]",
    accent: "bg-[var(--accent-soft)] text-[var(--accent)] border-transparent",
    success: "bg-[#e7f5ef] text-[var(--success)] border-transparent",
    warning: "bg-[#fef3e7] text-[var(--warning)] border-transparent",
    danger: "bg-[#fdecea] text-[var(--danger)] border-transparent",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
