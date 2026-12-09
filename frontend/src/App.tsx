import { DriverGate } from "./components/DriverGate";
import { DRIVER_ACCOUNTS } from "./services/driverAccounts";
import { LegalPage } from "./pages/LegalPage";
import { legalDocumentFromHash } from "./utils/legalRoutes";
import { SharedJourneyPage } from "./pages/SharedJourneyPage";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { IntroScreen } from "./components/landing/IntroScreen";
import { Dashboard } from "./pages/Dashboard";

import "./App.css";
import "./styles/responsive.css";
import "./styles/glass.css";

function App() {
  const [legalDocument, setLegalDocument] = useState(() => legalDocumentFromHash(window.location.hash));
  const [sharedToken, setSharedToken] = useState(
    () => new URLSearchParams(window.location.hash.slice(1))
      .get("journey"),
  );

  useEffect(() => {
    function updateSharedToken() {
      setLegalDocument(legalDocumentFromHash(window.location.hash));
      setSharedToken(
        new URLSearchParams(window.location.hash.slice(1))
          .get("journey"),
      );
    }

    window.addEventListener("hashchange", updateSharedToken);

    return () => {
      window.removeEventListener("hashchange", updateSharedToken);
    };
  }, []);
  const [showIntro, setShowIntro] = useState(
    () => sessionStorage.getItem("gotru-intro-seen") !== "true",
  );

  const completeIntro = useCallback(() => {
    sessionStorage.setItem("gotru-intro-seen", "true");
    setShowIntro(false);
  }, []);

  if (legalDocument) {
    return <LegalPage document={legalDocument} />;
  }

  if (sharedToken !== null) {
    return <SharedJourneyPage token={sharedToken} />;
  }

  return (
    <AnimatePresence mode="wait">
      {showIntro ? (
        <IntroScreen
          key="intro"
          onComplete={completeIntro}
        />
      ) : (
        <motion.div
          key="dashboard"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35 }}
        >
          {DRIVER_ACCOUNTS ? (
            <DriverGate>
              <Dashboard />
            </DriverGate>
          ) : (
            <Dashboard />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default App;


