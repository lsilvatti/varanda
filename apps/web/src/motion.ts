/**
 * How long something moves, in milliseconds, for what CSS alone cannot move. It comes from the same
 * variables, so it is zero for whoever asks their system for less motion.
 */
export function motionTime(name: "quick" | "normal" | "slow") {
  const styles = getComputedStyle(document.documentElement);
  const value = styles.getPropertyValue(`--varanda-motion-${name}`).trim();
  // Custom CSS can write anything there.
  const time = Number.parseFloat(value) || 0;
  return Math.max(time * (value.endsWith("ms") ? 1 : 1000), 0);
}
