"use client";

import type { ReactNode, MouseEvent, KeyboardEvent } from "react";
import { X } from "lucide-react";

type ModalProps = {
  open: boolean;
  title: string;
  description?: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  size?: "sm" | "md";
};

export function Modal({
  open,
  title,
  description,
  eyebrow,
  onClose,
  children,
  size = "md"
}: ModalProps) {
  if (!open) return null;

  function handleBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") onClose();
  }

  return (
    <div className="modal-backdrop" onMouseDown={handleBackdrop}>
      <section
        className={`modal-card modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-modal-title"
        onKeyDown={handleKeyDown}
        tabIndex={-1}
      >
        <header className="modal-header">
          <div>
            {eyebrow && <span className="modal-eyebrow">{eyebrow}</span>}
            <h2 id="app-modal-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button className="modal-close" type="button" onClick={onClose} aria-label="Close dialog">
            <X size={17} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  );
}
