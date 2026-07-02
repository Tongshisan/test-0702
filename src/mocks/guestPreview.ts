/**
 * Guest preview mock data — realistic fallback when sessionStorage is empty
 * but we still want to render the preview page without crashing.
 */

export interface GuestPreviewData {
  name: string;
  type: string;
  region: { label: string; country: string; lat: number; lon: number; sunHours: number } | null;
  season: string[];
  loads: { id: string; label: string; watts: number; hours: number; isAc: boolean }[];
  sizing: { batteryAh: number; solarW: number; dailyWh: number; sunHours: number };
}

export const DEFAULT_GUEST_PREVIEW: GuestPreviewData = {
  name: "My Van Rig",
  type: "van",
  region: {
    label: "New South Wales",
    country: "AU",
    lat: -33.87,
    lon: 151.21,
    sunHours: 5.2,
  },
  season: ["summer", "autumn", "winter", "spring"],
  loads: [
    { id: "fridge", label: "Fridge", watts: 60, hours: 24, isAc: false },
    { id: "lights", label: "LED Lights", watts: 20, hours: 5, isAc: false },
    { id: "fan", label: "Roof Fan", watts: 15, hours: 8, isAc: false },
    { id: "phone", label: "Phone Chargers", watts: 10, hours: 4, isAc: false },
    { id: "laptop", label: "Laptop", watts: 65, hours: 4, isAc: true },
    { id: "pump", label: "Water Pump", watts: 45, hours: 0.5, isAc: false },
  ],
  sizing: {
    batteryAh: 200,
    solarW: 400,
    dailyWh: 1840,
    sunHours: 5.2,
  },
};