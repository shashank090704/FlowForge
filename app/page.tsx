"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthenticationStatus } from "@nhost/nextjs";

export default function HomePage() {
  const { isAuthenticated, isLoading } = useAuthenticationStatus();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      router.replace(isAuthenticated ? "/dashboard" : "/login");
    }
  }, [isAuthenticated, isLoading, router]);

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", flexDirection: "column", gap: "1rem" }}>
      <div className="spinner" style={{ width: 32, height: 32 }} />
      <p className="text-secondary text-sm">Loading FlowForge…</p>
    </div>
  );
}
