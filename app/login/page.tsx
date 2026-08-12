"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSignInEmailPassword } from "@nhost/nextjs";
import Link from "next/link";
import toast from "react-hot-toast";
import { Zap, Mail, Lock, ArrowRight, Loader2, GitBranch, Cpu, Shield } from "lucide-react";

const features = [
  { icon: <GitBranch size={16} />, text: "Visual workflow builder" },
  { icon: <Cpu size={16} />, text: "AI-powered step execution" },
  { icon: <Shield size={16} />, text: "Human-in-the-loop approvals" },
];

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();
  const { signInEmailPassword, isLoading } = useSignInEmailPassword();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const result = await signInEmailPassword(email, password);
      if (result.isSuccess) {
        toast.success("Welcome back!");
        router.push("/dashboard");
      } else {
        console.error("SignIn Error:", result.error);
        const msg = result.error?.message ?? "Sign in failed";
        toast.error(`Sign in failed: ${msg}`);
      }
    } catch (err: any) {
      console.error("SignIn Exception:", err);
      toast.error(err?.message ?? "Sign in failed");
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      background: "var(--bg-primary)",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Ambient background */}
      <div style={{
        position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
        background: `
          radial-gradient(ellipse 70% 55% at 10% 50%, rgba(124, 58, 237, 0.08) 0%, transparent 60%),
          radial-gradient(ellipse 50% 40% at 90% 20%, rgba(79, 70, 229, 0.06) 0%, transparent 55%),
          radial-gradient(ellipse 40% 30% at 70% 90%, rgba(236, 72, 153, 0.04) 0%, transparent 50%)
        `
      }} />

      {/* Left panel — branding */}
      <div style={{
        width: "45%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "4rem 3.5rem",
        position: "relative",
        zIndex: 1,
      }} className="hide-mobile">
        {/* Logo */}
        <div className="flex items-center gap-3" style={{ marginBottom: "3rem" }}>
          <div style={{
            width: 44, height: 44, borderRadius: "var(--radius-md)",
            background: "linear-gradient(135deg, var(--violet), var(--indigo))",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 0 30px rgba(124, 58, 237, 0.4)",
          }}>
            <Zap size={22} color="white" />
          </div>
          <span style={{ fontSize: "1.4rem", fontWeight: 800, letterSpacing: "-0.03em" }}>
            Flow<span className="text-accent">Forge</span>
          </span>
        </div>

        <div style={{ marginBottom: "2.5rem" }}>
          <h1 style={{
            fontSize: "2.8rem", fontWeight: 800, lineHeight: 1.1,
            letterSpacing: "-0.04em", marginBottom: "1rem",
          }}>
            Automate your{" "}
            <span style={{
              background: "linear-gradient(135deg, var(--violet-light), var(--sky))",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}>
              AI workflows
            </span>
          </h1>
          <p style={{ fontSize: "1rem", lineHeight: 1.7, maxWidth: 340, color: "var(--text-secondary)" }}>
            Build, orchestrate, and monitor intelligent automation pipelines with human oversight built in.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {features.map((f, i) => (
            <div key={i} className="flex items-center gap-3" style={{
              padding: "0.75rem 1rem",
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: "var(--radius-md)",
              color: "var(--text-secondary)",
              fontSize: "0.875rem",
            }}>
              <span style={{ color: "var(--violet-light)" }}>{f.icon}</span>
              {f.text}
            </div>
          ))}
        </div>

        {/* Decorative grid */}
        <div style={{
          position: "absolute", bottom: "2rem", left: "3.5rem",
          display: "flex", gap: "0.4rem", flexWrap: "wrap", width: 120,
        }}>
          {Array.from({ length: 25 }).map((_, i) => (
            <div key={i} style={{
              width: 4, height: 4, borderRadius: 1,
              background: i % 3 === 0 ? "rgba(167,139,250,0.3)" : "rgba(255,255,255,0.06)",
            }} />
          ))}
        </div>
      </div>

      {/* Right panel — form */}
      <div style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
        position: "relative",
        zIndex: 1,
      }}>
        <div style={{ width: "100%", maxWidth: 420 }} className="animate-fade-in">
          <div style={{
            background: "rgba(22, 22, 31, 0.75)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "var(--radius-xl)",
            padding: "2.25rem",
            boxShadow: "0 24px 80px rgba(0,0,0,0.5), 0 0 0 1px rgba(124,58,237,0.05)",
          }}>
            {/* Mobile logo */}
            <div className="flex items-center gap-2 show-mobile" style={{ marginBottom: "1.5rem" }}>
              <div style={{
                width: 34, height: 34, borderRadius: "var(--radius-md)",
                background: "linear-gradient(135deg, var(--violet), var(--indigo))",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Zap size={16} color="white" />
              </div>
              <span style={{ fontSize: "1.1rem", fontWeight: 800, letterSpacing: "-0.03em" }}>
                Flow<span className="text-accent">Forge</span>
              </span>
            </div>

            <div style={{ marginBottom: "1.75rem" }}>
              <h2 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.375rem" }}>
                Sign in
              </h2>
              <p className="text-secondary text-sm">Welcome back to your workspace</p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="form-group">
                <label className="form-label" htmlFor="email">Email</label>
                <div style={{ position: "relative" }}>
                  <Mail size={15} style={{
                    position: "absolute", left: "0.75rem", top: "50%",
                    transform: "translateY(-50%)", color: "var(--text-muted)",
                    pointerEvents: "none",
                  }} />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    required
                    className="input"
                    style={{ paddingLeft: "2.25rem" }}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="password">Password</label>
                <div style={{ position: "relative" }}>
                  <Lock size={15} style={{
                    position: "absolute", left: "0.75rem", top: "50%",
                    transform: "translateY(-50%)", color: "var(--text-muted)",
                    pointerEvents: "none",
                  }} />
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="input"
                    style={{ paddingLeft: "2.25rem" }}
                  />
                </div>
              </div>

              <button
                type="submit"
                id="login-submit"
                className="btn btn-primary w-full"
                style={{ marginTop: "0.5rem", justifyContent: "center", padding: "0.75rem", fontSize: "0.9rem" }}
                disabled={isLoading}
              >
                {isLoading ? (
                  <><Loader2 size={16} style={{ animation: "spin 0.7s linear infinite" }} /> Signing in…</>
                ) : (
                  <>Sign in <ArrowRight size={16} /></>
                )}
              </button>
            </form>

            <div style={{ marginTop: "1.5rem", paddingTop: "1.5rem", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              <p className="text-sm text-secondary" style={{ textAlign: "center" }}>
                No account?{" "}
                <Link href="/signup" style={{ color: "var(--violet-light)", fontWeight: 600 }}>
                  Create one
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
