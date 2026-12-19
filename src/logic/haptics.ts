/**
 * Subtle tactile feedback helper using the Vibration API where supported.
 * Silently no-ops on desktop browsers or devices with vibration disabled.
 */
export const haptics = {
  threshold() {
    try {
      navigator.vibrate?.(12);
    } catch {
      // Ignore on unsupported environments
    }
  },
  tap() {
    try {
      navigator.vibrate?.(8);
    } catch {
      // Ignore on unsupported environments
    }
  },
  commit() {
    try {
      navigator.vibrate?.([10, 24, 14]);
    } catch {
      // Ignore on unsupported environments
    }
  },
};
