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
      reducedMotion ? 1200 : 4000,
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

        <motion.h1
          className="intro-tagline"
          style={{
            color: "#F5F7FA",
            fontSize: "clamp(19px, 4.5vw, 26px)",
            fontWeight: 700,
            letterSpacing: "-0.025em",
            lineHeight: 1.3,
            marginTop: 20,
          }}
          initial={{ opacity: reducedMotion ? 1 : 0 }}
          animate={{ opacity: 1 }}
          transition={{
            delay: reducedMotion ? 0 : 0.45,
            duration: reducedMotion ? 0 : 0.8,
          }}
        >
          Weather-Aware Truck Routing
        </motion.h1>

        <motion.p
          className="intro-tagline"
          initial={{ opacity: reducedMotion ? 1 : 0 }}
          animate={{ opacity: 1 }}
          transition={{
            delay: reducedMotion ? 0 : 0.8,
            duration: reducedMotion ? 0 : 0.8,
          }}
        >
          Smarter routes. Safer journeys.
        </motion.p>
      </motion.div>
    </motion.main>
  );
}
