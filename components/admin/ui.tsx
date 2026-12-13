"use client";

import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const selectClass =
  "h-11 rounded-2xl border border-border bg-surface-strong px-3 text-sm text-foreground shadow-inner shadow-black/[0.03]";

export interface UserNameLike {
  first_name?: string | null;
  last_name?: string | null;
  username?: string | null;
  chat_id?: string | number | null;
}

export function Section({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("space-y-3 p-4 sm:p-5", className)}>
      <p className="text-xs font-semibold uppercase tracking-[0.09em] text-muted">{title}</p>
      {children}
    </Card>
  );
}

export function Field({ label, value }: { label: string; value?: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1 text-xs">
      <span className="text-muted">{label}</span>
      <span className="truncate text-right">{value ?? "-"}</span>
    </div>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="text-xs text-red-400">{children}</p>;
}

export function Notice({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="text-xs text-muted">{children}</p>;
}

export function formatUserName(user: UserNameLike): string {
  return [user.first_name, user.last_name].filter(Boolean).join(" ") || user.username || String(user.chat_id ?? "");
}
