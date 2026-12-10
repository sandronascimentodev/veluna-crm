"use client";

import React from "react";
import { AlertCircle, Inbox, Lock, RefreshCw } from "lucide-react";

export function LoadingState({ label = "Carregando informações..." }: { label?: string }) {
  return (
    <div className="space-y-4 py-6" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-sm text-[#5A665E]">
        <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#B6935A] border-t-transparent" />
        <span>{label}</span>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-28 animate-pulse rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] p-5"
          >
            <div className="h-3 w-24 rounded bg-[#EFEAE0]" />
            <div className="mt-4 h-7 w-32 rounded bg-[#EFEAE0]" />
            <div className="mt-3 h-2.5 w-20 rounded bg-[#EFEAE0]" />
          </div>
        ))}
      </div>
      <div className="h-56 animate-pulse rounded-2xl border border-[#E2DACB] bg-[#FFFDF9]" />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8CEBC] bg-[#FFFDF9] px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F1E9DA] text-[#9B7B47]">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="font-serif text-xl font-semibold text-[#1C3A2F]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#5A665E]">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-[#E5C2BC] bg-[#FBF2F0] p-4 text-sm text-[#8F3A2F] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#D9ABA3] bg-white px-3 py-1.5 text-xs font-medium text-[#8F3A2F] transition hover:bg-[#F6E6E3] sm:self-auto"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Tentar novamente
        </button>
      ) : null}
    </div>
  );
}

export function RestrictedAccessState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E2DACB] bg-[#FFFDF9] px-6 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#EFEAE0] text-[#1C3A2F]">
        <Lock className="h-6 w-6" />
      </div>
      <h2 className="font-serif text-2xl font-semibold text-[#1C3A2F]">
        Área restrita ao Administrador
      </h2>
      <p className="mt-2 max-w-md text-sm text-[#5A665E]">
        Seu perfil atual (Atendente) tem acesso operacional a clientes, produtos, pedidos,
        entregas e cupons, sem visualização de custos ou relatórios financeiros sensíveis.
      </p>
    </div>
  );
}
