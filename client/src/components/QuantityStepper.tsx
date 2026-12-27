import { Minus, Plus } from 'lucide-react';

interface QuantityStepperProps {
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  label?: string;
}

export function QuantityStepper({ value, min = 1, max, onChange, disabled = false, label = 'Quantity' }: QuantityStepperProps) {
  const canDecrease = !disabled && value > min;
  const canIncrease = !disabled && value < max;

  return (
    <div className="inline-flex items-center rounded-xl bg-white ring-1 ring-slate-200" role="group" aria-label={label}>
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={!canDecrease}
        className="grid h-9 w-9 cursor-pointer place-items-center rounded-l-xl text-slate-600 transition hover:bg-slate-100 disabled:pointer-events-none disabled:opacity-35"
        aria-label="Decrease quantity"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="min-w-9 text-center text-sm font-semibold tabular-nums text-slate-900" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={!canIncrease}
        className="grid h-9 w-9 cursor-pointer place-items-center rounded-r-xl text-slate-600 transition hover:bg-slate-100 disabled:pointer-events-none disabled:opacity-35"
        aria-label="Increase quantity"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
