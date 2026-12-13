"use client";

import { PreciousMetalTrading } from "@/features/gold-trading/precious-metal-trading";

export function SilverTrading({
  onBack,
  onSelectMetal,
}: {
  onBack: () => void;
  onSelectMetal?: (metal: "gold" | "silver" | "platinum") => void;
}) {
  return <PreciousMetalTrading metal="silver" onBack={onBack} onSelectMetal={onSelectMetal} />;
}
