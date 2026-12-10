"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useCrm } from "@/context/CrmContext";

export function ToastContainer() {
  const { toasts, dismissToast } = useCrm();

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-96"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const style =
          toast.type === "success"
            ? "border-[#B8DAC7] bg-[#FFFDF9] text-[#1C3A2F]"
            : toast.type === "error"
              ? "border-[#E5C2BC] bg-[#FBF2F0] text-[#8F3A2F]"
              : "border-[#E2DACB] bg-[#FFFDF9] text-[#1F2A24]";

        const Icon =
          toast.type === "success"
            ? CheckCircle2
            : toast.type === "error"
              ? AlertCircle
              : Info;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${style}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#B6935A]" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{toast.title}</p>
              {toast.description ? (
                <p className="mt-0.5 text-xs text-[#5A665E]">{toast.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Fechar notificação"
              className="rounded p-1 text-[#5A665E] hover:bg-[#EFEAE0]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
