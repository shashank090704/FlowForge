"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSignUpEmailPassword } from "@nhost/nextjs";
import Link from "next/link";
import toast from "react-hot-toast";
import { Zap, Mail, Lock, User, ArrowRight, Loader2, CheckCircle2 } from "lucide-react";

const benefits = [
  "6 powerful step types (LLM, HTTP, DB, Notify, Branch, Approval)",
  "Real-time execution monitoring",
  "Human-in-the-loop approval gates",
];

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const router = useRouter();
  const { signUpEmailPassword, isLoading } = useSignUpEmailPassword();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const result = await signUpEmailPassword(email, password, { displayName });
      if (result.isSuccess) {
        toast.success("Account created! Welcome to FlowForge.");
        router.push("/dashboard");
      } else {
        console.error("SignUp Error:", result.error);
        const msg = result.error?.message || (typeof result.error === "object" ? JSON.stringify(result.error) : "Sign up failed");
        if (msg.toLowerCase().includes("already in use") || msg.toLowerCase().includes("already registered")) {
          toast.error("Email already registered! Please click Sign In below.");
        } else if (msg.toLowerCase().includes("network") || result.error?.status === 429) {
          toast.error("Nhost rate limit reached. Please wait 2 minutes or try signing in.");
        } else {
          toast.error(`Sign up failed: ${msg}`);
        }
      }
    } catch (err: any) {
      console.error("SignUp Exception:", err);
      toast.error(err?.message ?? "Sign up failed. Please try again.");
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
          radial-gradient(ellipse 70% 55% at 90% 50%, rgba(124, 58, 237, 0.07) 0%, transparent 60%),
          radial-gradient(ellipse 50% 40% at 10% 20%, rgba(79, 70, 229, 0.06) 0%, transparent 55%),
          radial-gradient(ellipse 40% 30% at 30% 90%, rgba(236, 72, 153, 0.04) 0%, transparent 50%)
        `
      }} />

      {/* Left panel — form */}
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
          {/* Logo */}
          <div className="flex items-center gap-3" style={{ marginBottom: "2rem" }}>
            <div style={{
              width: 40, height: 40, borderRadius: "var(--radius-md)",
              background: "linear-gradient(135deg, var(--violet), var(--indigo))",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 0 24px rgba(124, 58, 237, 0.35)",
            }}>
              <Zap size={20} color="white" />
            </div>
            <span style={{ fontSize: "1.3rem", fontWeight: 800, letterSpacing: "-0.03em" }}>
              Flow<span className="text-accent">Forge</span>
            </span>
          </div>

          <div style={{
            background: "rgba(22, 22, 31, 0.75)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "var(--radius-xl)",
            padding: "2.25rem",
            boxShadow: "0 24px 80px rgba(0,0,0,0.5), 0 0 0 1px rgba(124,58,237,0.05)",
          }}>
            <div style={{ marginBottom: "1.75rem" }}>
              <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.375rem" }}>
                Create your account
              </h1>
              <p className="text-secondary text-sm">Start building AI workflows today — free</p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="form-group">
                <label className="form-label" htmlFor="name">Display Name</label>
                <div style={{ position: "relative" }}>
                  <User size={15} style={{
                    position: "absolute", left: "0.75rem", top: "50%",
                    transform: "translateY(-50%)", color: "var(--text-muted)", pointerEvents: "none",
                  }} />
                  <input
                    id="name" type="text" value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Jane Smith" required className="input"
                    style={{ paddingLeft: "2.25rem" }}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="email">Email</label>
                <div style={{ position: "relative" }}>
                  <Mail size={15} style={{
                    position: "absolute", left: "0.75rem", top: "50%",
                    transform: "translateY(-50%)", color: "var(--text-muted)", pointerEvents: "none",
                  }} />
                  <input
                    id="email" type="email" value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com" required className="input"
                    style={{ paddingLeft: "2.25rem" }}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="password">Password</label>
                <div style={{ position: "relative" }}>
                  <Lock size={15} style={{
                    position: "absolute", left: "0.75rem", top: "50%",
                    transform: "translateY(-50%)", color: "var(--text-muted)", pointerEvents: "none",
                  }} />
                  <input
                    id="password" type="password" value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 9 characters" required minLength={9} className="input"
                    style={{ paddingLeft: "2.25rem" }}
                  />
                </div>
                <p className="text-xs text-muted" style={{ marginTop: "0.25rem" }}>
                  Nhost requires at least 9 characters
                </p>
              </div>

              <button
                id="signup-submit"
                type="submit"
                className="btn btn-primary w-full"
                style={{ marginTop: "0.5rem", justifyContent: "center", padding: "0.75rem", fontSize: "0.9rem" }}
                disabled={isLoading}
              >
                {isLoading ? (
                  <><Loader2 size={16} style={{ animation: "spin 0.7s linear infinite" }} /> Creating account…</>
                ) : (
                  <>Create account <ArrowRight size={16} /></>
                )}
              </button>
            </form>

            <div style={{ marginTop: "1.5rem", paddingTop: "1.5rem", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              <p className="text-sm text-secondary" style={{ textAlign: "center" }}>
                Already have an account?{" "}
                <Link href="/login" style={{ color: "var(--violet-light)", fontWeight: 600 }}>
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel — benefits */}
      <div style={{
        width: "42%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "4rem 3rem",
        position: "relative",
        zIndex: 1,
      }} className="hide-mobile">
        <div style={{
          background: "rgba(22, 22, 31, 0.5)",
          border: "1px solid rgba(255,255,255,0.06)",
          borderRadius: "var(--radius-xl)",
          padding: "2rem",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
        }}>
          <div style={{
            width: 52, height: 52,
            background: "linear-gradient(135deg, rgba(124,58,237,0.2), rgba(79,70,229,0.2))",
            border: "1px solid rgba(124,58,237,0.25)",
            borderRadius: "var(--radius-lg)",
            display: "flex", alignItems: "center", justifyContent: "center",
            marginBottom: "1.25rem",
          }}>
            <Zap size={24} style={{ color: "var(--violet-light)" }} />
          </div>
          <h2 style={{ fontSize: "1.5rem", marginBottom: "0.5rem", fontWeight: 700 }}>
            Everything you need to{" "}
            <span style={{
              background: "linear-gradient(135deg, var(--violet-light), var(--sky))",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}>
              ship AI faster
            </span>
          </h2>
          <p className="text-secondary text-sm" style={{ marginBottom: "1.5rem", lineHeight: 1.7 }}>
            FlowForge gives you a complete platform to build, run, and monitor AI-driven workflows without infrastructure headaches.
          </p>

          <div className="flex flex-col gap-3">
            {benefits.map((b, i) => (
              <div key={i} className="flex items-center gap-3" style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                <CheckCircle2 size={16} style={{ color: "var(--emerald)", flexShrink: 0 }} />
                {b}
              </div>
            ))}
          </div>

          <div style={{
            marginTop: "2rem",
            padding: "1rem",
            background: "rgba(124,58,237,0.08)",
            border: "1px solid rgba(124,58,237,0.15)",
            borderRadius: "var(--radius-md)",
          }}>
            <p className="text-xs" style={{ color: "var(--violet-light)", lineHeight: 1.6 }}>
              <strong>Free to get started.</strong> No credit card required. Deploy and run AI workflows instantly with your Nhost project.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
