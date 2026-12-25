// Real weather via Open-Meteo (https://open-meteo.com) — no API key required.
// Called from the browser; Open-Meteo sends permissive CORS headers.

export interface DailyForecast {
  date: string;
  tempMax: number;
  tempMin: number;
  precipProb: number;
  weatherCode: number;
}

export interface WeatherSnapshot {
  source: "Open-Meteo";
  temperature: number;
  humidity: number;
  windSpeed: number;
  precipProb: number;
  weatherCode: number;
  /** Spray-safe today? false if heavy rain likely or strong wind. */
  spraySafe: boolean;
  /** Human label for current conditions. */
  label: string;
  daily: DailyForecast[];
}

// WMO weather interpretation codes -> short label.
const CODE_LABELS: Record<number, string> = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Rime fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Dense drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  66: "Freezing rain",
  71: "Light snow",
  75: "Snow",
  80: "Rain showers",
  81: "Rain showers",
  82: "Violent rain showers",
  95: "Thunderstorm",
  96: "Thunderstorm with hail",
  99: "Thunderstorm with hail",
};

export function weatherCodeLabel(code: number): string {
  return CODE_LABELS[code] ?? "Unknown";
}

export class WeatherError extends Error {}

export async function fetchWeather(
  lat: number,
  lon: number,
  signal?: AbortSignal
): Promise<WeatherSnapshot> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto&forecast_days=6`;

  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new WeatherError(`Open-Meteo request failed: ${res.status}`);
  }
  const data = (await res.json()) as {
    current?: Record<string, number>;
    daily?: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      precipitation_probability_max: number[];
    };
  };

  if (!data.current || !data.daily) {
    throw new WeatherError("Open-Meteo returned an incomplete payload");
  }

  const c = data.current;
  const precipProb = c.precipitation_probability ?? 0;
  const windSpeed = c.wind_speed_10m ?? 0;
  const spraySafe = precipProb < 60 && windSpeed < 25;

  const daily: DailyForecast[] = data.daily.time.map((date, i) => ({
    date,
    tempMax: data.daily!.temperature_2m_max[i],
    tempMin: data.daily!.temperature_2m_min[i],
    precipProb: data.daily!.precipitation_probability_max[i] ?? 0,
    weatherCode: data.daily!.weather_code[i],
  }));

  return {
    source: "Open-Meteo",
    temperature: c.temperature_2m ?? 0,
    humidity: c.relative_humidity_2m ?? 0,
    windSpeed,
    precipProb,
    weatherCode: c.weather_code ?? 0,
    spraySafe,
    label: weatherCodeLabel(c.weather_code ?? 0),
    daily,
  };
}
