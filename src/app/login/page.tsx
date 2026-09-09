"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/Providers";

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [email, setEmail] = useState("maria@mobilegear.local");
  const [password, setPassword] = useState("User123!");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Login failed");
      await refresh();
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page">
      <form onSubmit={submit} className="panel box">
        <h1>Welcome back</h1>
        <p className="muted">Seeded logins: maria@mobilegear.local / User123! · admin@mobilegear.local / Admin123!</p>
        {error && <p className="alert-error">{error}</p>}
        <label className="label" htmlFor="email">Email</label>
        <input id="email" className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <label className="label" htmlFor="password">Password</label>
        <input id="password" className="input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "…" : "Login"}</button>
        <p className="muted">No account? <Link href="/register">Register</Link></p>
      </form>
      <style jsx>{`
        .page { padding: 3rem 0; display: flex; justify-content: center; }
        .box { width: min(26rem, 100%); padding: 1.8rem; display: grid; gap: 0.7rem; }
        .muted { color: var(--muted); }
      `}</style>
    </div>
  );
}
