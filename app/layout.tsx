import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";

export const metadata: Metadata = {
  title: "FlowForge — AI Agent Workflow Builder",
  description:
    "Build and chain AI agent workflows with real LLM calls, webhooks, approvals, and live step-by-step execution tracking.",
  keywords: ["AI", "workflow", "automation", "LLM", "agent", "nhost", "Hasura"],
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    title: "FlowForge — AI Agent Workflow Builder",
    description: "Chain AI agents into powerful automated workflows",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>
        <div className="hero-glow" aria-hidden="true" />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
