"use client";
import { useState } from "react";
import Header from "@/components/Header";

export default function AdminLogin() {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (res.ok) {
        window.location.reload();
        return;
      }
      const body = await res.json().catch(() => null);
      setError(body?.message ?? "Incorrect code");
      setCode("");
    } catch {
      setError("No connection. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen">
      <Header />
      <form onSubmit={submit} className="mx-auto mt-16 flex max-w-sm flex-col gap-4 px-6">
        <h2 className="text-2xl font-bold">Admin</h2>
        <label htmlFor="code" className="font-medium">Admin code</label>
        <input
          id="code"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className={`rounded-xl border bg-surface-raised px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-brand ${error ? "border-danger" : "border-ink/20"}`}
        />
        {error && <p role="alert" className="-mt-2 text-sm text-danger">{error}</p>}
        <button disabled={submitting || !code} className="rounded-xl bg-brand px-5 py-3 text-lg font-semibold text-brand-fg disabled:opacity-50">
          {submitting ? "Checking…" : "Enter"}
        </button>
      </form>
    </main>
  );
}
