"use client";

import { PreciousMetalTrading } from "@/features/gold-trading/precious-metal-trading";

export function PlatinumTrading({
  onBack,
  onSelectMetal,
}: {
  onBack: () => void;
  onSelectMetal?: (metal: "gold" | "silver" | "platinum") => void;
}) {
  return <PreciousMetalTrading metal="platinum" onBack={onBack} onSelectMetal={onSelectMetal} />;
}
