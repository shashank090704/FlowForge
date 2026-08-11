"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthenticationStatus, useSignOut, useUserData } from "@nhost/nextjs";
import Link from "next/link";
import { Zap, LayoutDashboard, GitBranch, Settings, LogOut, Plus } from "lucide-react";
import { useOrg } from "@/contexts/OrgContext";
import { QuotaIndicator } from "@/components/ui/QuotaIndicator";
import { OrgSwitcher } from "@/components/ui/OrgSwitcher";

const navItems = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/workflows", label: "Workflows", icon: GitBranch },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthenticationStatus();
  const router = useRouter();
  const pathname = usePathname();
  const { signOut } = useSignOut();
  const user = useUserData();
  const { currentOrg } = useOrg();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", gap: "0.75rem" }}>
        <div className="spinner" style={{ width: 28, height: 28 }} />
        <span className="text-secondary text-sm">Loading…</span>
      </div>
    );
  }

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
  };

  const initials = user?.displayName
    ? user.displayName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()
    : (user?.email?.[0]?.toUpperCase() ?? "U");

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        {/* Logo */}
        <div style={{ padding: "1.25rem 1rem 0.75rem" }}>
          <div className="flex items-center gap-2">
            <div style={{
              width: 32, height: 32, borderRadius: "var(--radius-md)",
              background: "linear-gradient(135deg, var(--violet), var(--indigo))",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 0 18px rgba(124, 58, 237, 0.35)", flexShrink: 0,
            }}>
              <Zap size={16} color="white" />
            </div>
            <span style={{ fontSize: "1.05rem", fontWeight: 800, letterSpacing: "-0.03em" }}>
              Flow<span className="text-accent">Forge</span>
            </span>
          </div>
        </div>

        {/* Org Switcher */}
        <div style={{ padding: "0.5rem 0.75rem 0.5rem" }}>
          <OrgSwitcher />
        </div>

        <div className="divider" style={{ margin: "0 0.75rem 0.5rem" }} />

        {/* Navigation */}
        <nav style={{ padding: "0 0.625rem", flex: 1, display: "flex", flexDirection: "column", gap: "0.125rem" }}>
          {navItems.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
            return (
              <Link key={href} href={href} className={`nav-link ${isActive ? "active" : ""}`}>
                <Icon size={16} />
                {label}
              </Link>
            );
          })}

          <div style={{ marginTop: "0.625rem" }}>
            <Link
              href="/dashboard/workflows/new"
              className="btn btn-primary w-full"
              style={{ justifyContent: "center", fontSize: "0.8rem", padding: "0.5rem 0.75rem" }}
            >
              <Plus size={14} />
              New Workflow
            </Link>
          </div>
        </nav>

        {/* Quota indicator */}
        {currentOrg && (
          <div style={{ padding: "0.5rem 0.75rem" }}>
            <QuotaIndicator orgId={currentOrg.id} />
          </div>
        )}

        <div className="divider" style={{ margin: "0 0.75rem" }} />

        {/* User info */}
        <div style={{ padding: "0.625rem 0.75rem 1rem" }}>
          <div style={{
            display: "flex", alignItems: "center", gap: "0.625rem",
            padding: "0.625rem 0.75rem",
            background: "rgba(255,255,255,0.03)",
            borderRadius: "var(--radius-md)",
            border: "1px solid rgba(255,255,255,0.06)",
            marginBottom: "0.5rem",
          }}>
            <div style={{
              width: 30, height: 30, borderRadius: "50%",
              background: "linear-gradient(135deg, var(--violet), var(--pink))",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "0.7rem", fontWeight: 700, color: "white", flexShrink: 0,
              boxShadow: "0 0 10px rgba(124,58,237,0.25)",
            }}>
              {initials}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-primary)" }} className="truncate">
                {user?.displayName ?? "User"}
              </div>
              <div className="text-xs truncate" style={{ color: "var(--text-muted)" }}>{user?.email}</div>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="btn btn-ghost w-full"
            style={{ justifyContent: "center", fontSize: "0.78rem", padding: "0.4rem", color: "var(--text-muted)" }}
          >
            <LogOut size={13} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="main-content">
        {children}
      </main>
    </div>
  );
}
