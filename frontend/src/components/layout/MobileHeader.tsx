import { useTranslation } from "../../utils/language";
import { LanguageSelector } from "../LanguageSelector";
import { useQuery } from "@tanstack/react-query";

import {
  Radio,
  RefreshCw,
  WifiOff,
  LoaderCircle,
} from "lucide-react";

import { getHealth } from "../../services/api";

import wordmark from "../../assets/brand/gotru-wordmark.webp";

export function MobileHeader() {
  const t = useTranslation();
  const health = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => getHealth(signal),
    retry: false,
    networkMode: "always",
    refetchInterval: 60000,
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  });

  const online = health.data?.status === "ok" && !health.isError;
  const checking = health.isFetching;

  return (
    <header className="mobile-header">
      <div className="mobile-header-inner">
        <img
          src={wordmark}
          alt="GOtru"
          className="mobile-brand-logo"
        />

        <LanguageSelector />
        <button
          type="button"
          disabled={checking}
          onClick={() => void health.refetch()}
          aria-label="Refresh API connection"
          title="Tap to retry API connection"
          style={{ cursor: "pointer", font: "inherit" }}
          className={
            "mobile-api-status " +
            (online ? "online" : "offline")
          }
        >
          {checking ? (
            <LoaderCircle size={14} className="spin" />
          ) : online ? (
            <Radio size={14} />
          ) : (
            <WifiOff size={14} />
          )}

          <span>
            {checking
              ? t("Connecting")
              : online
                ? t("API online")
                : t("API offline")}
          </span>
          {!checking && <RefreshCw size={14} aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}
