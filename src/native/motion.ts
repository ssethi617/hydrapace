import type { DeviceMotionMeasurement } from 'expo-sensors';

import { computeTiltSloshPhysics, type TiltSloshOutput } from '@/domain';

export type MotionTiltHandler = (physics: TiltSloshOutput) => void;

const UPDATE_INTERVAL_MS = 33;
const SMOOTHING_ALPHA = 0.28;
const RAD_TO_DEG = 180 / Math.PI;
const STANDARD_GRAVITY = 9.80665;

interface DeviceMotionSubscription {
  remove: () => void;
}

interface DeviceMotionLike {
  isAvailableAsync: () => Promise<boolean>;
  setUpdateInterval: (intervalMs: number) => void;
  addListener: (listener: (measurement: DeviceMotionMeasurement) => void) => DeviceMotionSubscription;
}

function getDeviceMotionSensor(): DeviceMotionLike | null {
  try {
    const loaded: unknown = require('expo-sensors');
    if (
      typeof loaded === 'object' &&
      loaded !== null &&
      'DeviceMotion' in loaded &&
      typeof loaded.DeviceMotion === 'object' &&
      loaded.DeviceMotion !== null &&
      'isAvailableAsync' in loaded.DeviceMotion &&
      typeof loaded.DeviceMotion.isAvailableAsync === 'function' &&
      'setUpdateInterval' in loaded.DeviceMotion &&
      typeof loaded.DeviceMotion.setUpdateInterval === 'function' &&
      'addListener' in loaded.DeviceMotion &&
      typeof loaded.DeviceMotion.addListener === 'function'
    ) {
      return loaded.DeviceMotion as DeviceMotionLike;
    }
  } catch {
    // DeviceMotion unavailable in headless or test environments.
  }
  return null;
}

function extractRawTiltDeg(measurement: DeviceMotionMeasurement): number | null {
  const gamma = measurement.rotation?.gamma;
  if (typeof gamma === 'number' && Number.isFinite(gamma)) {
    return gamma * RAD_TO_DEG;
  }
  const ax = measurement.accelerationIncludingGravity?.x;
  if (typeof ax === 'number' && Number.isFinite(ax)) {
    const ratio = Math.max(-1, Math.min(1, ax / STANDARD_GRAVITY));
    return Math.asin(ratio) * RAD_TO_DEG;
  }
  return null;
}

function extractShakeAccelG(measurement: DeviceMotionMeasurement): number {
  const accel = measurement.acceleration;
  if (!accel) {
    return 0;
  }
  const { x, y, z } = accel;
  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    typeof z !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(z)
  ) {
    return 0;
  }
  return Math.hypot(x, y, z) / STANDARD_GRAVITY;
}

export function subscribeDeviceMotion(onUpdate: MotionTiltHandler): () => void {
  let disposed = false;
  let subscription: DeviceMotionSubscription | null = null;
  let hasSample = false;
  let smoothedTiltDeg = 0;
  let lastTimestampMs = 0;
  let lastSloshAtMs = 0;

  const sensor = getDeviceMotionSensor();
  if (!sensor) {
    return () => {};
  }

  void (async () => {
    try {
      const available = await sensor.isAvailableAsync();
      if (!available || disposed) {
        return;
      }
      sensor.setUpdateInterval(UPDATE_INTERVAL_MS);
      subscription = sensor.addListener((measurement) => {
        if (disposed) {
          return;
        }
        try {
          const rawTiltDeg = extractRawTiltDeg(measurement);
          const shakeAccelG = extractShakeAccelG(measurement);
          if (rawTiltDeg === null && shakeAccelG <= 0) {
            return;
          }
          const nowMs = Date.now();
          let angularSpeedDegPerSec = 0;

          if (rawTiltDeg !== null) {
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
          }

          const physics = computeTiltSloshPhysics({
            tiltDeg: smoothedTiltDeg,
            angularSpeedDegPerSec,
            nowMs,
            lastSloshAtMs,
            shakeAccelG,
          });
          if (physics.shouldTriggerSloshSound) {
            lastSloshAtMs = nowMs;
          }
          onUpdate(physics);
        } catch {
          // Swallow transient sensor listener errors.
        }
      });
    } catch {
      // Silent fallback if motion sensor cannot initialize.
    }
  })();

  return () => {
    disposed = true;
    try {
      subscription?.remove();
    } catch {
      // Silent fallback during cleanup.
    }
    subscription = null;
  };
}
