import { useQuery } from "@tanstack/react-query";
import {
  CloudSun,
  Radio,
} from "lucide-react";

import { getHealth } from "../../services/api";

export function Header({ name }: { name?: string } = {}) {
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
          ROUTE INTELLIGENCE PLATFORM
        </p>

        <h1>Journey Planner</h1>
        {name && <p>Welcome, {name.split(/\s+/)[0]}.</p>}
      </div>

      <div className="header-actions">
        <div className="header-weather">
          <CloudSun size={20} />
          <span>Weather intelligence</span>
        </div>

        <div
          className={`api-status ${
            online ? "online" : "offline"
          }`}
        >
          <Radio size={15} />

          {isFetching
            ? "Connecting"
            : online
              ? "API online"
              : "API offline"}
        </div>
      </div>
    </header>
  );
}
