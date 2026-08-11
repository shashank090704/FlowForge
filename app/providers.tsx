"use client";

import { NhostProvider } from "@nhost/nextjs";
import { nhost } from "@/lib/nhost";
import { Toaster } from "react-hot-toast";
import { OrgProvider } from "@/contexts/OrgContext";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <NhostProvider nhost={nhost}>
      <OrgProvider>
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
              color: "var(--text-primary)",
              borderRadius: "var(--radius-md)",
              fontSize: "0.875rem",
            },
          }}
        />
      </OrgProvider>
    </NhostProvider>
  );
}
