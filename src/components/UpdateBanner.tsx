"use client";

import { useEffect, useState } from "react";

export function UpdateBanner() {
  const current = process.env.NEXT_PUBLIC_APP_VERSION || "development";
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;

    const checkForUpdate = async () => {
      try {
        const response = await fetch("/app-version", {
          cache: "no-store",
        });

        if (!response.ok) return;

        const data: { version?: string } = await response.json();

        if (
          active &&
          !dismissed &&
          data.version &&
          data.version !== current
        ) {
          setVisible(true);
        }
      } catch {}
    };

    void checkForUpdate();

    const interval = window.setInterval(() => {
      void checkForUpdate();
    }, 60000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkForUpdate();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [current, dismissed]);

  if (!visible) return null;

  return (
    <div className="fixed right-4 top-4 z-[200] w-[calc(100%-2rem)] max-w-[360px] animate-in slide-in-from-top-3 fade-in duration-300">
      <div
        role="status"
        className="relative overflow-hidden rounded-xl border border-border bg-background p-4 shadow-2xl"
      >
        <button
          type="button"
          onClick={() => {
            setDismissed(true);
            setVisible(false);
          }}
          aria-label="Fechar aviso de atualização"
          className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>

        <div className="flex items-start gap-3 pr-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-500">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 7v5h-5" />
              <path d="M4 17v-5h5" />
              <path d="M5.64 9a8 8 0 0 1 13.13-2L20 12" />
              <path d="M4 12l1.23 5a8 8 0 0 0 13.13-2" />
            </svg>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-wide text-blue-500">
              LOGÍSTICAS BILL
            </p>
            <h2 className="mt-1 text-sm font-semibold text-foreground">
              Nova atualização disponível!
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Uma nova versão está disponível. Clique no botão abaixo para atualizar.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 active:scale-[0.98]"
          >
            Atualizar agora
          </button>
        </div>
      </div>
    </div>
  );
}