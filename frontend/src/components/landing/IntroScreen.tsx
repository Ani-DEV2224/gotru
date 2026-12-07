import { useEffect } from "react";
import {
  motion,
  useReducedMotion,
} from "motion/react";

import { Brand } from "../ui/Brand";

const animations = import.meta.glob(
  "../../assets/brand/*.gif",
  {
    eager: true,
    import: "default",
  },
) as Record<string, string>;

interface IntroScreenProps {
  onComplete: () => void;
}

export function IntroScreen({
  onComplete,
}: IntroScreenProps) {
  const reducedMotion = useReducedMotion();

  const animation =
    animations["../../assets/brand/gotru-intro.gif"];

  useEffect(() => {
    const timer = window.setTimeout(
      onComplete,
      reducedMotion ? 250 : 2600,
    );

    return () => window.clearTimeout(timer);
  }, [onComplete, reducedMotion]);

  return (
    <motion.main
      className="intro-screen"
      exit={{ opacity: 0 }}
      transition={{
        duration: reducedMotion ? 0 : 0.45,
      }}
    >
      <div className="intro-grid" />
      <div className="intro-glow" />

      <motion.div
        className="intro-content"
        initial={{
          opacity: 0,
          scale: reducedMotion ? 1 : 0.85,
        }}
        animate={{
          opacity: 1,
          scale: 1,
        }}
        transition={{
          duration: reducedMotion ? 0 : 0.7,
        }}
      >
        {animation && !reducedMotion ? (
          <img
            className="intro-animation"
            src={animation}
            alt="GOtru"
          />
        ) : (
          <Brand />
        )}

        <motion.p
          className="intro-tagline"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{
            delay: reducedMotion ? 0 : 0.5,
          }}
        >
          Smarter routes. Safer journeys.
        </motion.p>

        <div className="intro-loading-track">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: reducedMotion ? 0 : 2.3,
              ease: "easeInOut",
            }}
          />
        </div>

        <p className="intro-caption">
          WEATHER-AWARE ROUTE INTELLIGENCE
        </p>
      </motion.div>

      <button
        className="intro-skip"
        onClick={onComplete}
      >
        Skip introduction
      </button>
    </motion.main>
  );
}
