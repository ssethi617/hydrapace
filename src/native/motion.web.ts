import { computeTiltSloshPhysics, type TiltSloshOutput } from '@/domain';

export type MotionTiltHandler = (physics: TiltSloshOutput) => void;

const SMOOTHING_ALPHA = 0.28;

function requiresOrientationPermission(): boolean {
  if (typeof DeviceOrientationEvent === 'undefined') {
    return true;
  }
  return (
    'requestPermission' in DeviceOrientationEvent &&
    typeof DeviceOrientationEvent.requestPermission === 'function'
  );
}

export function subscribeDeviceMotion(onUpdate: MotionTiltHandler): () => void {
  if (
    typeof window === 'undefined' ||
    typeof window.addEventListener !== 'function' ||
    requiresOrientationPermission()
  ) {
    return () => {};
  }

  let hasSample = false;
  let smoothedTiltDeg = 0;
  let lastTimestampMs = 0;
  let lastSloshAtMs = 0;

  const handleOrientation = (event: DeviceOrientationEvent): void => {
    try {
      if (typeof event.gamma !== 'number' || !Number.isFinite(event.gamma)) {
        return;
      }
      const rawTiltDeg = event.gamma;
      const nowMs = Date.now();
      let angularSpeedDegPerSec = 0;

      if (!hasSample) {
        hasSample = true;
        smoothedTiltDeg = rawTiltDeg;
      } else {
        const prevTiltDeg = smoothedTiltDeg;
        smoothedTiltDeg = smoothedTiltDeg + SMOOTHING_ALPHA * (rawTiltDeg - smoothedTiltDeg);
        const dtSec = Math.max(0.016, (nowMs - lastTimestampMs) / 1000);
        angularSpeedDegPerSec = (smoothedTiltDeg - prevTiltDeg) / dtSec;
      }
      lastTimestampMs = nowMs;

      const physics = computeTiltSloshPhysics({
        tiltDeg: smoothedTiltDeg,
        angularSpeedDegPerSec,
        nowMs,
        lastSloshAtMs,
      });
      if (physics.shouldTriggerSloshSound) {
        lastSloshAtMs = nowMs;
      }
      onUpdate(physics);
    } catch {
      // Swallow transient orientation errors.
    }
  };

  try {
    window.addEventListener('deviceorientation', handleOrientation, { passive: true });
  } catch {
    return () => {};
  }

  return () => {
    try {
      window.removeEventListener('deviceorientation', handleOrientation);
    } catch {
      // Silent fallback during cleanup.
    }
  };
}
