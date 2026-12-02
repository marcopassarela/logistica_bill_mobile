"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

let modalLockCount = 0;
let previousBodyOverflow = "";
let previousHtmlOverflow = "";

export function ModalPortal({
  children,
  lockScroll = true,
}: {
  children: ReactNode;
  lockScroll?: boolean;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (lockScroll) {
      if (modalLockCount === 0) {
        previousBodyOverflow = document.body.style.overflow;
        previousHtmlOverflow = document.documentElement.style.overflow;

        document.body.style.overflow = "hidden";
        document.documentElement.style.overflow = "hidden";
      }

      modalLockCount += 1;
    }

    setMounted(true);

    return () => {
      if (!lockScroll) return;

      modalLockCount = Math.max(0, modalLockCount - 1);

      if (modalLockCount === 0) {
        document.body.style.overflow = previousBodyOverflow;
        document.documentElement.style.overflow = previousHtmlOverflow;
      }
    };
  }, [lockScroll]);

  if (!mounted) return null;

  return createPortal(children, document.body);
}
