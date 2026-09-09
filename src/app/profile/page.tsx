"use client";

import { useAuth } from "@/components/Providers";
import { initials } from "@/lib/format";

export default function ProfilePage() {
  const { user, loading } = useAuth();
  if (loading) return <div className="container page"><h1>Profile</h1><p>Loading…</p></div>;
  if (!user) return <div className="container page"><h1>Profile</h1><p className="alert-error">Login to see your profile.</p></div>;

  return (
    <div className="container page">
      <h1>Profile</h1>
      <div className="panel box">
        <div className="avatar">{initials(user.firstName, user.lastName)}</div>
        <h2>{user.firstName} {user.lastName}</h2>
        <p className="muted">{user.email} · {user.role}</p>
        <div className="grid">
          <div><span>Notifications</span><strong>Order updates on</strong></div>
          <div><span>Currency</span><strong>USD</strong></div>
          <div><span>Payments</span><strong>Mock provider</strong></div>
          <div><span>Member since</span><strong>{user.createdAt.slice(0, 10)}</strong></div>
        </div>
      </div>
      <style jsx>{`
        .page { padding: 2.5rem 0; display: grid; gap: 1rem; }
        .box { padding: 1.6rem; }
        .avatar { width: 3.4rem; height: 3.4rem; border-radius: 1rem; background: var(--ember); display: flex; align-items: center; justify-content: center; font-weight: 900; }
        .muted { color: var(--muted); }
        .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.8rem; margin-top: 1rem; }
        .grid div { border: 1px solid var(--line); border-radius: 0.8rem; padding: 0.8rem 1rem; display: grid; }
        .grid span { color: var(--dim); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.1em; }
      `}</style>
    </div>
  );
}
