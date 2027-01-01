import { useEffect, useState } from "react";

const VISIBLE_MS = 8000;

type Step = { message: string; undo: () => void };

/** Offers to take back the last step for a few seconds. */
export function useUndo() {
  const [step, setStep] = useState<Step | null>(null);
  useEffect(() => {
    if (!step) return;
    const timer = setTimeout(() => setStep(null), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [step]);

  const notice = step && (
    <div className="undo" role="status">
      <span>{step.message}</span>
      <button
        className="text-button"
        onClick={() => {
          step.undo();
          setStep(null);
        }}
      >
        Undo
      </button>
    </div>
  );
  const offer = (message: string, undo: () => void) => setStep({ message, undo });
  return { notice, offer };
}
