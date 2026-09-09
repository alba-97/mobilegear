"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/Providers";

export default function RegisterPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [form, setForm] = useState({ firstName: "Demo", lastName: "User", email: "demo@mobilegear.local", password: "Demo123!" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function set(key: keyof typeof form, value: string) {
    setForm({ ...form, [key]: value });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Register failed");
      await refresh();
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Register failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page">
      <form onSubmit={submit} className="panel box">
        <h1>Join MobileGear</h1>
        {error && <p className="alert-error">{error}</p>}
        <div className="grid">
          <div>
            <label className="label" htmlFor="firstName">First name</label>
            <input id="firstName" className="input" value={form.firstName} onChange={(event) => set("firstName", event.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="lastName">Last name</label>
            <input id="lastName" className="input" value={form.lastName} onChange={(event) => set("lastName", event.target.value)} required />
          </div>
        </div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" className="input" type="email" value={form.email} onChange={(event) => set("email", event.target.value)} required />
        <label className="label" htmlFor="password">Password</label>
        <input id="password" className="input" type="password" value={form.password} onChange={(event) => set("password", event.target.value)} required minLength={6} />
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "…" : "Create account"}</button>
        <p className="muted">Have an account? <Link href="/login">Login</Link></p>
      </form>
      <style jsx>{`
        .page { padding: 3rem 0; display: flex; justify-content: center; }
        .box { width: min(30rem, 100%); padding: 1.8rem; display: grid; gap: 0.7rem; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.7rem; }
        .muted { color: var(--muted); }
      `}</style>
    </div>
  );
}
