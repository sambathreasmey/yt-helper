import type { Metadata } from "next";
import { CsxStockBoard } from "@/components/csx/csx-stock-board";

const pageTitle = "CSX Live Stock Prices — Cambodia Securities Exchange";
const pageDescription =
  "Real-time Cambodia Securities Exchange (CSX) Main Board & Growth Board stock prices in KHR — live market breadth, gainers, losers, and instant search.";

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: "https://sambathreasmey.online/live-stock-csx-price/" },
  openGraph: {
    type: "website",
    url: "https://sambathreasmey.online/live-stock-csx-price/",
    title: pageTitle,
    description: pageDescription,
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
  },
};

export default function LiveStockCsxPricePage() {
  return <CsxStockBoard />;
}
