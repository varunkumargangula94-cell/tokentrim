import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TokenTrim — Cut Your LLM Bill Without Cutting Quality",
  description:
    "Audit your monthly LLM API spend across OpenAI, Anthropic, Gemini, Mistral, DeepSeek, and Llama in 30 seconds. Powered by Meterline.",
  openGraph: {
    title: "TokenTrim — LLM Cost Optimizer by Meterline",
    description:
      "See exact monthly and annual savings from model right-sizing, prompt caching, batch pricing, routing, and committed capacity.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenTrim — LLM Cost Optimizer by Meterline",
    description:
      "Cut your monthly LLM API spend without cutting quality. No login required.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
