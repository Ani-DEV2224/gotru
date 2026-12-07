import { useQuery } from "@tanstack/react-query";

import {
  Radio,
  WifiOff,
  LoaderCircle,
} from "lucide-react";

import { getHealth } from "../../services/api";

import wordmark from "../../assets/brand/gotru-wordmark.webp";

export function MobileHeader() {
  const health = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => getHealth(signal),
    refetchInterval: 60000,
  });

  const online = health.isSuccess && !health.isError;

  return (
    <header className="mobile-header">
      <div className="mobile-header-inner">
        <img
          src={wordmark}
          alt="GOtru"
          className="mobile-brand-logo"
        />

        <div
          className={
            "mobile-api-status " +
            (online ? "online" : "offline")
          }
        >
          {health.isPending ? (
            <LoaderCircle size={14} className="spin" />
          ) : online ? (
            <Radio size={14} />
          ) : (
            <WifiOff size={14} />
          )}

          <span>
            {health.isPending
              ? "Connecting"
              : online
                ? "API online"
                : "API offline"}
          </span>
        </div>
      </div>
    </header>
  );
}
