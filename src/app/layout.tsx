import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TokenTrim — LLM Cost Optimizer by Meterline",
  description:
    "Audit your monthly LLM API spend in 30 seconds. See model downgrades, prompt caching, batch pricing, routing, and Meterline committed capacity savings.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
