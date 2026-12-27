import * as Location from 'expo-location';

import { toLocalDateKey } from '@/domain';
import type { WeatherForecastResult } from './types';

let cachedForecast: WeatherForecastResult | null = null;

interface OpenMeteoPayload {
  daily?: {
    temperature_2m_max?: Array<number | null>;
  };
}

function parseDailyHighCelsius(payload: unknown): number | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }
  const candidate = payload as OpenMeteoPayload;
  const first = candidate.daily?.temperature_2m_max?.[0];
  if (typeof first !== 'number' || !Number.isFinite(first)) {
    return null;
  }
  return Math.round(first * 10) / 10;
}

export async function fetchDailyHighWeather(now = new Date()): Promise<WeatherForecastResult> {
  const todayKey = toLocalDateKey(now);
  if (cachedForecast && cachedForecast.fetchedDate === todayKey) {
    return { ...cachedForecast, source: 'cached' };
  }

  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      return {
        highCelsius: 24,
        fetchedDate: todayKey,
        source: 'offline-fallback',
        locationLabel: 'Location disabled (mild default)',
      };
    }

    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Low,
    });
    const lat = pos.coords.latitude.toFixed(2);
    const lon = pos.coords.longitude.toFixed(2);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max&forecast_days=1&timezone=auto`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data: unknown = await response.json();
      const highCelsius = parseDailyHighCelsius(data);
      if (highCelsius === null) {
        throw new Error('Malformed Open-Meteo response');
      }
      cachedForecast = {
        highCelsius,
        fetchedDate: todayKey,
        source: 'open-meteo',
        locationLabel: `${lat}°, ${lon}°`,
      };
      return cachedForecast;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return {
      highCelsius: 29,
      fetchedDate: todayKey,
      source: 'offline-fallback',
      locationLabel: 'Offline cache (29°C preview)',
    };
  }
}
