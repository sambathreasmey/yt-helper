"use client";

import { PreciousMetalTrading } from "@/features/gold-trading/precious-metal-trading";

export function SilverTrading({ onBack }: { onBack: () => void }) {
  return <PreciousMetalTrading metal="silver" onBack={onBack} />;
}
