import {
  ChevronUp,
  ChevronDown,
} from "lucide-react";

interface WeightStepperProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function WeightStepper({
  value,
  onChange,
  disabled = false,
}: WeightStepperProps) {
  const weight = Number(value) || 0;
  const step = 500;
  const maximum = 200000;

  function adjustWeight(direction: number) {
    const next = Math.min(
      maximum,
      Math.max(0, weight + direction * step),
    );

    onChange(String(next));
  }

  return (
    <div className="weight-stepper">
      <button
        type="button"
        className="weight-stepper-button"
        aria-label="Increase cargo weight by 500 pounds"
        title="Increase weight"
        disabled={disabled || weight >= maximum}
        onClick={() => adjustWeight(1)}
      >
        <ChevronUp size={15} strokeWidth={2.5} />
      </button>

      <button
        type="button"
        className="weight-stepper-button"
        aria-label="Decrease cargo weight by 500 pounds"
        title="Decrease weight"
        disabled={disabled || weight <= 0}
        onClick={() => adjustWeight(-1)}
      >
        <ChevronDown size={15} strokeWidth={2.5} />
      </button>
    </div>
  );
}
