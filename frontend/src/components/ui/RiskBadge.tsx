import { useTranslation } from "../../utils/language";
import type { RiskLevel } from "../../types/weather";
import { riskLabel } from "../../utils/formatters";

interface RiskBadgeProps {
  level: RiskLevel;
}

export function RiskBadge({ level }: RiskBadgeProps) {
  const t = useTranslation();
  return (
    <span className={`risk-badge risk-${level}`}>
      <span className="risk-badge-dot" />
      {t(riskLabel(level))}
    </span>
  );
}
