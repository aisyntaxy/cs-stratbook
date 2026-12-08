"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    const supabase = createClient();

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message === "Invalid login credentials" ? "Email ou mot de passe incorrect." : error.message);
        setLoading(false);
        return;
      }
      window.location.href = "/";
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setLoading(false);
    if (error) return setError(error.message);
    if (data.session) {
      window.location.href = "/";
    } else {
      setInfo("Compte créé ! Clique sur le lien reçu par email pour l'activer, puis connecte-toi.");
      setMode("login");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-panel/90 shadow-xl shadow-black/20 p-6">
        <div>
          <h1 className="text-2xl font-bold">CS Stratbook</h1>
          <p className="text-sm text-muted">{mode === "login" ? "Connexion" : "Créer un compte"}</p>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-muted">Email</span>
          <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>

        <label className="block space-y-1">
          <span className="text-xs text-muted">Mot de passe {mode === "signup" && "(6 caractères min.)"}</span>
          <div className="relative">
            <input
              className="input pr-20"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted hover:text-white"
            >
              {showPassword ? "Masquer" : "Afficher"}
            </button>
          </div>
        </label>

        {error && <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
        {info && <p className="rounded-xl bg-ok/10 p-3 text-sm text-ok">{info}</p>}

        <button
          disabled={loading}
          className="w-full rounded-xl bg-accent py-2.5 font-bold text-ground shadow-lg shadow-accent/20 hover:brightness-110 disabled:opacity-50"
        >
          {loading ? "…" : mode === "login" ? "Se connecter" : "Créer le compte"}
        </button>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError(null);
          }}
          className="w-full text-sm text-muted hover:text-white"
        >
          {mode === "login" ? "Pas de compte ? Créer un compte" : "Déjà un compte ? Se connecter"}
        </button>
      </form>
    </div>
  );
}
