// City dataset: coordinates for the live Open-Meteo fetch + deterministic
// winter/summer PM2.5 baselines (CPCB-typical winter profiles) used as the
// offline fallback model when the live feed is unreachable.

export interface City {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  winterPm25: number; // typical Nov-Jan baseline ug/m3
  summerPm25: number; // Apr-Jul baseline
}

export const CITIES: City[] = [
  { id: "delhi", name: "Delhi", region: "NCR", lat: 28.61, lon: 77.21, winterPm25: 175, summerPm25: 55 },
  { id: "ghaziabad", name: "Ghaziabad", region: "NCR", lat: 28.67, lon: 77.43, winterPm25: 180, summerPm25: 60 },
  { id: "faridabad", name: "Faridabad", region: "NCR", lat: 28.41, lon: 77.31, winterPm25: 160, summerPm25: 55 },
  { id: "gurugram", name: "Gurugram", region: "NCR", lat: 28.46, lon: 77.03, winterPm25: 150, summerPm25: 50 },
  { id: "noida", name: "Noida", region: "NCR", lat: 28.57, lon: 77.32, winterPm25: 158, summerPm25: 52 },
  { id: "lucknow", name: "Lucknow", region: "UP", lat: 26.85, lon: 80.95, winterPm25: 168, summerPm25: 58 },
  { id: "kanpur", name: "Kanpur", region: "UP", lat: 26.45, lon: 80.33, winterPm25: 152, summerPm25: 56 },
  { id: "patna", name: "Patna", region: "Bihar", lat: 25.59, lon: 85.14, winterPm25: 148, summerPm25: 54 },
  { id: "jaipur", name: "Jaipur", region: "Rajasthan", lat: 26.91, lon: 75.79, winterPm25: 112, summerPm25: 45 },
  { id: "amritsar", name: "Amritsar", region: "Punjab", lat: 31.63, lon: 74.87, winterPm25: 118, summerPm25: 42 },
  { id: "kolkata", name: "Kolkata", region: "WB", lat: 22.57, lon: 88.36, winterPm25: 88, summerPm25: 40 },
  { id: "mumbai", name: "Mumbai", region: "MH", lat: 19.08, lon: 72.88, winterPm25: 58, summerPm25: 30 },
  { id: "pune", name: "Pune", region: "MH", lat: 18.52, lon: 73.86, winterPm25: 62, summerPm25: 32 },
  { id: "hyderabad", name: "Hyderabad", region: "TS", lat: 17.39, lon: 78.49, winterPm25: 55, summerPm25: 28 },
  { id: "bengaluru", name: "Bengaluru", region: "KA", lat: 12.97, lon: 77.59, winterPm25: 45, summerPm25: 24 },
  { id: "chennai", name: "Chennai", region: "TN", lat: 13.08, lon: 80.27, winterPm25: 48, summerPm25: 26 },
];

export function getCity(id: string | null | undefined): City {
  if (!id) return CITIES[0];
  return CITIES.find((c) => c.id === id.toLowerCase()) ?? CITIES[0];
}
