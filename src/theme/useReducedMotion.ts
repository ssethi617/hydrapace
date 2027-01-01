import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export interface ReducedMotionState {
  reducedMotion: boolean;
  osReducedMotion: boolean;
}

/**
 * Tracks the OS Reduce Motion accessibility setting and combines it with the
 * user's in-app preference. Falls back to `false` on runtimes without support.
 */
export function useReducedMotion(userPref?: boolean): ReducedMotionState {
  const [osReducedMotion, setOsReducedMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    let subscription: { remove?: () => void } | null = null;

    try {
      const checkPromise = AccessibilityInfo.isReduceMotionEnabled?.();
      if (checkPromise && typeof checkPromise.then === 'function') {
        checkPromise
          .then((enabled) => {
            if (mounted) {
              setOsReducedMotion(Boolean(enabled));
            }
          })
          .catch(() => {
            if (mounted) {
              setOsReducedMotion(false);
            }
          });
      }
    } catch {
      if (mounted) {
        setOsReducedMotion(false);
      }
    }

    try {
      const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
        if (mounted) {
          setOsReducedMotion(Boolean(enabled));
        }
      });
      if (sub) {
        subscription = sub;
      }
    } catch {
      subscription = null;
    }

    return () => {
      mounted = false;
      try {
        subscription?.remove?.();
      } catch {
        // Ignore cleanup errors on unsupported runtimes.
      }
    };
  }, []);

  return {
    reducedMotion: osReducedMotion || Boolean(userPref),
    osReducedMotion,
  };
}
