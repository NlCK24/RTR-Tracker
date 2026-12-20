"use client";

import useSWR from "swr";
import { useEffect, useState } from "react";
import { useApp } from "./AppProvider";

// Open-Meteo: free, keyless; called from the phone so no server key is needed.
const ICON: [number, string][] = [[0, "☀️"], [2, "⛅"], [3, "☁️"], [48, "🌫️"], [67, "🌧️"], [77, "🌨️"], [82, "🌦️"], [99, "⛈️"]];
const icon = (code: number) => ICON.find(([max]) => code <= max)?.[1] ?? "🌡️";
const fahrenheit = () => /^(en-US|en-LR|my)/.test(navigator.language);

export function WeatherChip() {
  const { me } = useApp();
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);

  useEffect(() => {
    if (me.household?.latitude != null && me.household.longitude != null) {
      setCoords({ lat: me.household.latitude, lon: me.household.longitude });
      return;
    }
    const cached = localStorage.getItem("duo:coords");
    if (cached) return setCoords(JSON.parse(cached));
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        const c = { lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2) };
        localStorage.setItem("duo:coords", JSON.stringify(c));
        setCoords(c);
      },
      () => {},
      { maximumAge: 36e5, timeout: 8000 },
    );
  }, [me.household?.latitude, me.household?.longitude]);

  const unit = typeof navigator !== "undefined" && fahrenheit() ? "fahrenheit" : "celsius";
  const { data } = useSWR<{ current: { temperature_2m: number; weather_code: number } }>(
    coords ? `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,weather_code&temperature_unit=${unit}` : null,
    (u: string) => fetch(u).then((r) => r.json()),
    { refreshInterval: 30 * 60_000, revalidateOnFocus: false },
  );
  if (!data?.current) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2 py-0.5 text-xs font-medium text-ink-soft">
      <span aria-hidden>{icon(data.current.weather_code)}</span>
      {Math.round(data.current.temperature_2m)}°
    </span>
  );
}
