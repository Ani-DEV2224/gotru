import { Route } from "lucide-react";

const assets = import.meta.glob(
  "../../assets/brand/*.webp",
  {
    eager: true,
    import: "default",
  },
) as Record<string, string>;

interface BrandProps {
  compact?: boolean;
}

export function Brand({ compact = false }: BrandProps) {
  const logo =
    assets["../../assets/brand/gotru-wordmark.webp"];

  return (
    <div className={`gotru-brand ${compact ? "compact" : ""}`}>
      {logo ? (
        <img src={logo} alt="GOtru" />
      ) : (
        <>
          <Route
            className="brand-symbol"
            strokeWidth={1.6}
          />

          <span className="brand-wordmark">
            GO<span>tru</span>
          </span>
        </>
      )}
    </div>
  );
}

