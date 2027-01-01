import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "./i18n";

const VISIBLE_MS = 8000;

type Step = { message: string; label: string; act?: () => void };

/** Offers to take back the last step for a few seconds, or to go one further. */
export function useUndo() {
  const [step, setStep] = useState<Step | null>(null);
  useEffect(() => {
    if (!step) return;
    const timer = setTimeout(() => setStep(null), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [step]);

  // Outside of the page, which would otherwise carry it along.
  const notice = step && createPortal(
    <div className="undo" role="status">
      <span>{step.message}</span>
      {step.act && (
        <button
          className="text-button"
          onClick={() => {
            setStep(null);
            step.act?.();
          }}
        >
          {step.label}
        </button>
      )}
    </div>,
    document.body,
  );
  const offer = (message: string, act?: () => void, label = t.undo) =>
    setStep({ message, act, label });
  return { notice, offer };
}
