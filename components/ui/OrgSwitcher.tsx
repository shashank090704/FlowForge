"use client";

import { useState } from "react";
import { useOrg } from "@/contexts/OrgContext";
import { ChevronDown, Building2, Check } from "lucide-react";

export function OrgSwitcher() {
  const { orgs, currentOrg, currentRole, setCurrentOrgId } = useOrg();
  const [open, setOpen] = useState(false);

  if (!currentOrg) return null;

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          width: "100%", display: "flex", alignItems: "center", gap: "0.5rem",
          background: "var(--bg-elevated)", border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-md)", padding: "0.5rem 0.625rem",
          cursor: "pointer", color: "var(--text-primary)", transition: "all 0.2s"
        }}
      >
        <div style={{
          width: 26, height: 26, borderRadius: "var(--radius-sm)",
          background: "linear-gradient(135deg, var(--violet), var(--indigo))",
          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
        }}>
          <Building2 size={13} color="white" />
        </div>
        <div style={{ flex: 1, textAlign: "left", minWidth: 0 }}>
          <div style={{ fontSize: "0.8rem", fontWeight: 600 }} className="truncate">{currentOrg.name}</div>
          <div style={{ fontSize: "0.65rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{currentRole}</div>
        </div>
        <ChevronDown size={14} style={{ color: "var(--text-muted)", flexShrink: 0, transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
      </button>

      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0,
          background: "var(--bg-elevated)", border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-md)", overflow: "hidden",
          boxShadow: "var(--shadow-lg)", zIndex: 100
        }}>
          {orgs.map(({ role, organization }) => (
            <button
              key={organization.id}
              onClick={() => { setCurrentOrgId(organization.id); setOpen(false); }}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: "0.5rem",
                padding: "0.625rem 0.75rem", background: "none", border: "none",
                cursor: "pointer", color: "var(--text-primary)", textAlign: "left",
                transition: "background 0.15s", fontSize: "0.825rem"
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-card-hover)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: "0.8rem" }} className="truncate">{organization.name}</div>
                <div style={{ fontSize: "0.65rem", color: "var(--text-muted)", textTransform: "uppercase" }}>{role}</div>
              </div>
              {organization.id === currentOrg.id && <Check size={14} style={{ color: "var(--violet-light)", flexShrink: 0 }} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
