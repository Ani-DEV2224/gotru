import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { IntroScreen } from "./components/landing/IntroScreen";
import { Dashboard } from "./pages/Dashboard";

import "./App.css";
import "./styles/responsive.css";
import "./styles/glass.css";

function App() {
  const [showIntro, setShowIntro] = useState(
    () => sessionStorage.getItem("gotru-intro-seen") !== "true",
  );

  const completeIntro = useCallback(() => {
    sessionStorage.setItem("gotru-intro-seen", "true");
    setShowIntro(false);
  }, []);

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
          <Dashboard />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default App;


