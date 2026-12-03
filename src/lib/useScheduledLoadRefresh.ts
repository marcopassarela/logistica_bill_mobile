"use client";

import { useEffect, useRef } from "react";

export function useScheduledLoadRefresh(
  onRelease: () => void | Promise<void>,
  relevantModules: readonly string[],
  enabled = true
) {
  const onReleaseRef = useRef(onRelease);

  useEffect(() => {
    onReleaseRef.current = onRelease;
  }, [onRelease]);

  const modulesKey = relevantModules.join("|");

  useEffect(() => {
    if (!enabled) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    let requestId = 0;

    const modules = new Set(modulesKey.split("|"));

    const scheduleNext = async () => {
      const currentRequest = ++requestId;

      if (timer) clearTimeout(timer);

      try {
        const response = await fetch(
          "/api/carregamentos/proxima-liberacao",
          { cache: "no-store" }
        );

        if (disposed || currentRequest !== requestId) return;

        if (!response.ok) {
          timer = setTimeout(() => void scheduleNext(), 30000);
          return;
        }

        const result = await response.json();
        const nextAt = result.nextAt
          ? new Date(result.nextAt).getTime()
          : null;

        if (!nextAt || !Number.isFinite(nextAt)) {
          timer = setTimeout(() => void scheduleNext(), 30000);
          return;
        }

        const delay = nextAt - Date.now();

        timer = setTimeout(() => {
          if (disposed) return;

          if (Date.now() < nextAt) {
            void scheduleNext();
            return;
          }

          Promise.resolve(onReleaseRef.current())
            .catch(() => {})
            .finally(() => {
              if (!disposed) void scheduleNext();
            });
        }, Math.min(Math.max(delay + 1000, 0), 2147000000));
      } catch {
        // Recupera falhas transitórias sem depender de atualização manual.
        if (!disposed && currentRequest === requestId) {
          timer = setTimeout(() => void scheduleNext(), 30000);
        }
      }
    };

    const handleDataChanged = (event: Event) => {
      const detail = (event as CustomEvent<{
        modules?: string[];
        mutationIds?: string[];
        hasUntrackedChanges?: boolean;
      }>).detail;
      const changedModules = detail?.modules ?? [];

      // A própria tela já aplicou a alteração de forma otimista. Evita
      // consultar novamente a próxima liberação no mesmo ciclo.
      if (
        !detail?.hasUntrackedChanges &&
        Array.isArray(detail?.mutationIds) &&
        detail.mutationIds.length > 0
      ) return;

      if (changedModules.some((module) => modules.has(module))) {
        void scheduleNext();
      }
    };

    void scheduleNext();

    window.addEventListener("logistica:data-changed", handleDataChanged);

    return () => {
      disposed = true;
      requestId++;

      if (timer) clearTimeout(timer);

      window.removeEventListener("logistica:data-changed", handleDataChanged);
    };
  }, [modulesKey, enabled]);
}
