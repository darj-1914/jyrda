"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { Button, Field, TextInput } from "./ui";

export function LoginScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"entrar" | "criar">("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      if (mode === "entrar") {
        await signIn(email.trim(), password);
      } else {
        const message = await signUp(email.trim(), password);
        if (message) {
          setNotice(message);
        }
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Falha inesperada.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-3xl font-semibold tracking-tight text-slate-900">jyrda</p>
          <p className="mt-1 text-sm text-slate-500">Seu controle financeiro, simples.</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <Field label="E-mail">
            <TextInput
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="voce@email.com"
            />
          </Field>

          <Field label="Senha">
            <TextInput
              type="password"
              autoComplete={mode === "entrar" ? "current-password" : "new-password"}
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="mínimo 6 caracteres"
            />
          </Field>

          {error ? <p className="text-xs text-rose-600">{error}</p> : null}
          {notice ? <p className="text-xs text-emerald-600">{notice}</p> : null}

          <Button type="submit" disabled={busy} className="mt-1 py-2.5">
            {busy ? "Aguarde..." : mode === "entrar" ? "Entrar" : "Criar conta"}
          </Button>

          <button
            type="button"
            onClick={() => {
              setMode(mode === "entrar" ? "criar" : "entrar");
              setError(null);
              setNotice(null);
            }}
            className="text-xs text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
          >
            {mode === "entrar" ? "Não tenho conta, criar agora" : "Já tenho conta, entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}

export function SetupNotice() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-2xl font-semibold tracking-tight text-slate-900">jyrda</p>
        <p className="mt-1 text-sm text-slate-500">Falta conectar o banco de dados (Supabase).</p>

        <ol className="mt-5 flex flex-col gap-2 text-sm text-slate-600">
          <li>1. Crie um projeto grátis em supabase.com.</li>
          <li>2. Em SQL Editor, cole e rode o arquivo <code className="rounded bg-slate-100 px-1">supabase/schema.sql</code>.</li>
          <li>3. Em Project Settings &gt; API, copie a URL e a anon key.</li>
          <li>4. Crie um <code className="rounded bg-slate-100 px-1">.env.local</code> a partir do <code className="rounded bg-slate-100 px-1">.env.local.example</code> e preencha as duas variáveis.</li>
          <li>5. Reinicie o servidor (<code className="rounded bg-slate-100 px-1">npm run dev</code>).</li>
        </ol>
      </div>
    </div>
  );
}
