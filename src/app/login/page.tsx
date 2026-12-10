"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, ShieldCheck, ArrowRight, Eye, EyeOff } from "lucide-react";
import { useCrm } from "@/context/CrmContext";
import { ErrorBanner } from "@/components/ui/StateViews";

export default function LoginPage() {
  const { user, login, isDemoMode, isLoading } = useCrm();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && user) {
      router.replace("/");
    }
  }, [isLoading, user, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    const res = await login(email, password);
    setSubmitting(false);
    if (res.ok) {
      router.replace("/");
    } else {
      setFormError(res.error || "Não foi possível entrar.");
    }
  }

  async function handleQuickLogin(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setFormError(null);
    setSubmitting(true);
    const res = await login(demoEmail, demoPassword);
    setSubmitting(false);
    if (res.ok) {
      router.replace("/");
    } else {
      setFormError(res.error || "Erro ao entrar.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F4EE] px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E2DACB] bg-[#FFFDF9] shadow-xl">
        {/* Header elegante */}
        <div className="bg-[#1C3A2F] px-7 py-8 text-center text-[#F7F4EE]">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#B6935A]/50 bg-[#142A22] text-[#D1B37A]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-3xl font-semibold tracking-wide">
            Veluna
          </h1>
          <p className="mt-1 text-xs tracking-[0.18em] text-[#D1B37A] uppercase">
            CRM Operacional • Porto Velho, RO
          </p>
        </div>

        <div className="p-6 sm:p-7">
          {formError ? (
            <div className="mb-4">
              <ErrorBanner message={formError} />
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-wide text-[#1C3A2F] uppercase">
                E-mail corporativo
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5A665E]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@veluna.com.br"
                  className="w-full rounded-xl border border-[#D8CEBC] bg-[#FFFDF9] py-2.5 pr-3.5 pl-10 text-sm text-[#1F2A24] outline-none transition focus:border-[#1C3A2F] focus:ring-2 focus:ring-[#1C3A2F]/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-wide text-[#1C3A2F] uppercase">
                Senha
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5A665E]" />
                <input
                  type={showPass ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#D8CEBC] bg-[#FFFDF9] py-2.5 pr-10 pl-10 text-sm text-[#1F2A24] outline-none transition focus:border-[#1C3A2F] focus:ring-2 focus:ring-[#1C3A2F]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-[#5A665E] hover:text-[#1C3A2F]"
                  aria-label="Mostrar ou ocultar senha"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1C3A2F] px-4 py-3 text-sm font-semibold text-[#FFFDF9] shadow-sm transition hover:bg-[#264D3E] disabled:opacity-60"
            >
              {submitting ? "Verificando acesso..." : "Entrar no CRM"}
              <ArrowRight className="h-4 w-4 text-[#D1B37A]" />
            </button>
          </form>

          {isDemoMode ? (
            <div className="mt-6 rounded-2xl border border-[#E2DACB] bg-[#F7F4EE] p-4">
              <p className="text-xs font-semibold tracking-wide text-[#1C3A2F] uppercase">
                Acessos rápidos (Modo Demonstração)
              </p>
              <p className="mt-1 text-xs text-[#5A665E]">
                Teste as permissões de cada perfil com um clique:
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() =>
                    handleQuickLogin("admin@veluna.com.br", "admin123")
                  }
                  className="rounded-xl border border-[#B6935A]/60 bg-[#FFFDF9] px-3 py-2.5 text-left transition hover:bg-[#F1E9DA]"
                >
                  <span className="block text-xs font-semibold text-[#1C3A2F]">
                    Administrador
                  </span>
                  <span className="block text-[11px] text-[#5A665E]">
                    Acesso total + Financeiro
                  </span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() =>
                    handleQuickLogin("atendente@veluna.com.br", "atendente123")
                  }
                  className="rounded-xl border border-[#D8CEBC] bg-[#FFFDF9] px-3 py-2.5 text-left transition hover:bg-[#EFEAE0]"
                >
                  <span className="block text-xs font-semibold text-[#1C3A2F]">
                    Atendente
                  </span>
                  <span className="block text-[11px] text-[#5A665E]">
                    Operação sem custos
                  </span>
                </button>
              </div>
            </div>
          ) : null}

          <p className="mt-5 text-center text-[11px] text-[#5A665E]">
            Privacidade e discrição garantidas. Ambiente exclusivo para operação interna.
          </p>
        </div>
      </div>
    </div>
  );
}
