import type { LucideIcon } from "lucide-react";

interface MetricCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  description: string;
  accent?: string;
}

export function MetricCard({
  icon: Icon,
  label,
  value,
  description,
  accent = "cyan",
}: MetricCardProps) {
  return (
    <article
      className={`metric-card accent-${accent}`}
    >
      <div className="metric-heading">
        <span>{label}</span>

        <Icon
          size={19}
          strokeWidth={1.7}
        />
      </div>

      <strong className="metric-value">
        {value}
      </strong>

      <p className="metric-description">
        {description}
      </p>
    </article>
  );
}
