import { Check } from "lucide-react";

export interface StepItem {
  id: string;
  label: string;
  description?: string;
}

export function StepIndicator({
  steps,
  currentIndex,
  onStepClick,
}: {
  steps: StepItem[];
  currentIndex: number;
  onStepClick?: (index: number) => void;
}) {
  return (
    <nav aria-label="Progress" className="w-full">
      <ol className="grid gap-2 sm:grid-cols-4">
        {steps.map((step, idx) => {
          const completed = idx < currentIndex;
          const active = idx === currentIndex;
          const clickable = Boolean(onStepClick);
          return (
            <li key={step.id}>
              <button
                type="button"
                disabled={!clickable}
                onClick={() => onStepClick?.(idx)}
                className={`w-full text-left flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                  active
                    ? "border-emerald-700 bg-emerald-50/70 text-emerald-950"
                    : completed
                    ? "border-emerald-200 bg-white text-slate-900"
                    : "border-slate-200 bg-white text-slate-500"
                } ${clickable ? "cursor-pointer hover:border-slate-300" : "cursor-default"}`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    active
                      ? "bg-emerald-700 text-white"
                      : completed
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{step.label}</div>
                  {step.description && (
                    <div className="text-[11px] text-slate-500 truncate hidden sm:block">
                      {step.description}
                    </div>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
