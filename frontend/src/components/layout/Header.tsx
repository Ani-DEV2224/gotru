import { useTranslation } from "../../utils/language";
import { LanguageSelector } from "../LanguageSelector";
import { useQuery } from "@tanstack/react-query";
import {
  CloudSun,
  Radio,
} from "lucide-react";

import { getHealth } from "../../services/api";

export function Header() {
  const t = useTranslation();
  const { data, isError, isFetching } = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => getHealth(signal),
    retry: false,
    networkMode: "always",
    refetchInterval: 60_000,
  });

  const online = !isError && data?.status === "ok";

  return (
    <header className="dashboard-header">
      <div>
        <p className="section-eyebrow">
          {t("ROUTE INTELLIGENCE PLATFORM")}
        </p>

        <h1>{t("Journey Planner")}</h1>
      </div>

      <div className="header-actions">
        <LanguageSelector />
        <div className="header-weather">
          <CloudSun size={20} />
          <span>{t("Weather intelligence")}</span>
        </div>

        <div
          className={`api-status ${
            online ? "online" : "offline"
          }`}
        >
          <Radio size={15} />

          {isFetching
            ? t("Connecting")
            : online
              ? t("API online")
              : t("API offline")}
        </div>
      </div>
    </header>
  );
}
