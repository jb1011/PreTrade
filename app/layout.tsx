import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PreTrade — maths, not advice",
  description:
    "See the cost of a perpetual futures trade before you place it: slippage, funding, distance to liquidation.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
