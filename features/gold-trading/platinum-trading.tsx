"use client";

import { PreciousMetalTrading } from "@/features/gold-trading/precious-metal-trading";

export function PlatinumTrading({ onBack }: { onBack: () => void }) {
  return <PreciousMetalTrading metal="platinum" onBack={onBack} />;
}
