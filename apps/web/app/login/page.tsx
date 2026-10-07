"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";

export default function Login() {
  const r = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [org, setOrg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      if (mode === "login") {
        await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password: pw }),
        });
      } else {
        await api("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, password: pw, organization: org }),
        });
      }
      r.replace("/");
    } catch (x) {
      setErr(x instanceof Error ? x.message : mode === "login" ? "Sign-in failed" : "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen grid place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4" aria-describedby={err ? "err" : undefined}>
        <div className="font-mono text-2xl tracking-[0.35em] text-kaen">KAEN</div>
        <p className="text-sm text-mute">AI that negotiates. Deals that deliver.</p>
        
        <div className="flex border-b border-line mb-2 font-mono text-xs">
          <button
            type="button"
            className={`flex-1 py-2 text-center ${mode === "login" ? "text-kaen border-b-2 border-kaen font-bold" : "text-mute hover:text-white"}`}
            onClick={() => { setMode("login"); setErr(""); }}
          >
            SIGN IN
          </button>
          <button
            type="button"
            className={`flex-1 py-2 text-center ${mode === "signup" ? "text-kaen border-b-2 border-kaen font-bold" : "text-mute hover:text-white"}`}
            onClick={() => { setMode("signup"); setErr(""); }}
          >
            SIGN UP
          </button>
        </div>

        <label className="block">
          <span className="label">Work email</span>
          <input
            className="input mt-1"
            type="email"
            required
            autoComplete="username"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        {mode === "signup" && (
          <label className="block">
            <span className="label">Organization Name</span>
            <input
              className="input mt-1"
              type="text"
              required
              minLength={2}
              placeholder="Acme Corp"
              value={org}
              onChange={(e) => setOrg(e.target.value)}
            />
          </label>
        )}

        <label className="block">
          <span className="label">Password</span>
          <input
            className="input mt-1"
            type="password"
            required
            minLength={8}
            placeholder="At least 8 characters"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
        </label>

        {err && <p id="err" role="alert" className="text-sm text-red-400">{err}</p>}

        <button className="btn w-full" disabled={busy}>
          {busy ? (mode === "login" ? "Signing in…" : "Creating account…") : (mode === "login" ? "Sign in" : "Create Account")}
        </button>

        <div className="text-center pt-2">
          {mode === "login" ? (
            <p className="text-xs text-mute">
              Don&apos;t have an account?{" "}
              <button
                type="button"
                className="text-kaen underline hover:text-white"
                onClick={() => { setMode("signup"); setErr(""); }}
              >
                Sign up
              </button>
            </p>
          ) : (
            <p className="text-xs text-mute">
              Already have an account?{" "}
              <button
                type="button"
                className="text-kaen underline hover:text-white"
                onClick={() => { setMode("login"); setErr(""); }}
              >
                Sign in
              </button>
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
