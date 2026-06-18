import { ref, get, set } from "firebase/database";
import { database } from "@/lib/firebase";

// Helper stations/coordinates
const STATIONS = {
  GORO: { name: "Goro", lat: 8.9570, lng: 38.8240 },
  MEGENAGNA: { name: "Megenagna", lat: 9.0120, lng: 38.7835 },
  SUMMIT: { name: "Summit", lat: 9.0195, lng: 38.8365 },
  AYAT: { name: "Ayat", lat: 9.0380, lng: 38.8540 },
  CMC: { name: "CMC", lat: 9.0260, lng: 38.8195 },
  PIASSA: { name: "Piassa", lat: 9.0340, lng: 38.7485 },
  FOUR_KILO: { name: "4 Kilo", lat: 9.0320, lng: 38.7630 },
  MERKATO: { name: "Merkato", lat: 9.0270, lng: 38.7380 },
  BOLE: { name: "Bole", lat: 8.9960, lng: 38.7840 },
  MEXICO: { name: "Mexico", lat: 9.0100, lng: 38.7530 },
  TORHAILOCH: { name: "Torhailoch", lat: 9.0010, lng: 38.7130 },
  LEBU: { name: "Lebu", lat: 8.9780, lng: 38.7020 },
  SARBET: { name: "Sarbet", lat: 9.0050, lng: 38.7420 },
  GERJI: { name: "Gerji", lat: 8.9980, lng: 38.8100 },
  KAZANCHIS: { name: "Kazanchis", lat: 9.0160, lng: 38.7710 },
  SARIS: { name: "Saris", lat: 8.9630, lng: 38.7530 },
  KALITI: { name: "Kaliti", lat: 8.9350, lng: 38.7460 },
  ARAT_KILO: { name: "Arat Kilo", lat: 9.0350, lng: 38.7630 },
  STADIUM: { name: "Stadium", lat: 9.0140, lng: 38.7570 },
  MESKEL_SQ: { name: "Meskel Sq.", lat: 9.0110, lng: 38.7630 },
  AUTOBUS: { name: "Autobus Tera", lat: 9.0220, lng: 38.7390 },
  BOLE_MEDH: { name: "Bole Medhanialem", lat: 9.0010, lng: 38.7930 },
};

const DEFAULT_ROUTES = [
  { id: "R-01", name: "Goro - Megenagna", from: "Goro", to: "Megenagna", distance: 8.5, duration: 25 },
  { id: "R-02", name: "Summit - Ayat", from: "Summit", to: "Ayat", distance: 4.2, duration: 15 },
  { id: "R-03", name: "CMC - Piassa", from: "CMC", to: "Piassa", distance: 12.0, duration: 40 },
  { id: "R-04", name: "4 Kilo - Merkato", from: "4 Kilo", to: "Merkato", distance: 5.6, duration: 20 },
  { id: "R-05", name: "Bole - Mexico", from: "Bole", to: "Mexico", distance: 7.8, duration: 22 },
  { id: "R-06", name: "Torhailoch - Lebu", from: "Torhailoch", to: "Lebu", distance: 9.2, duration: 30 },
  { id: "R-07", name: "Sarbet - Gerji", from: "Sarbet", to: "Gerji", distance: 11.5, duration: 35 },
  { id: "R-08", name: "Kazanchis - Saris", from: "Kazanchis", to: "Saris", distance: 10.0, duration: 28 },
];

const DEFAULT_BUS_OPERATORS = [
  { id: "op-swift", name: "SwiftRide Express", contactEmail: "swift@mail.com" },
  { id: "op-metro", name: "MetroLink", contactEmail: "metro@mail.com" },
  { id: "op-skyline", name: "Skyline Travels", contactEmail: "skyline@mail.com" },
];

const DEFAULT_BUSES = [
  { id: "AA-001", busNumber: "AA-001", operatorId: "op-swift", routeId: "R-01", capacity: 30, currentPassengers: 12, status: "online", driver: "Abebe K." },
  { id: "AA-008", busNumber: "AA-008", operatorId: "op-metro", routeId: "R-05", capacity: 40, currentPassengers: 24, status: "online", driver: "Dawit M." },
  { id: "AA-012", busNumber: "AA-012", operatorId: "op-skyline", routeId: "R-03", capacity: 30, currentPassengers: 18, status: "online", driver: "Selam T." },
  { id: "AA-017", busNumber: "AA-017", operatorId: "op-swift", routeId: "R-04", capacity: 30, currentPassengers: 8, status: "online", driver: "Yonas G." },
];

const DEFAULT_PASSENGERS = {
  "RFID-4821": { name: "Abebe Worku", email: "abebe@mail.com", balance: 450, cardUid: "RFID-4821", status: "active" },
  "RFID-7193": { name: "Sara Tadesse", email: "sara@mail.com", balance: 1200, cardUid: "RFID-7193", status: "active" },
  "RFID-5567": { name: "Hana Bekele", email: "hana@mail.com", balance: 820, cardUid: "RFID-5567", status: "active" },
  "RFID-8901": { name: "Yonas Gebre", email: "yonas@mail.com", balance: 340, cardUid: "RFID-8901", status: "active" },
  "RFID-A3F92B": { name: "Demo User", email: "demo@mail.com", balance: 1250, cardUid: "RFID-A3F92B", status: "active" },
};

export async function seedDatabase() {
  try {
    const busesRef = ref(database, "buses");
    const snapshot = await get(busesRef);
    
    if (snapshot.exists()) {
      // Database already seeded
      return;
    }
    
    console.log("[Seed] Seeding database with default mock data...");
    
    // Seed stations
    await set(ref(database, "stations"), STATIONS);
    
    // Seed routes
    const routesMap: Record<string, typeof DEFAULT_ROUTES[number]> = {};
    DEFAULT_ROUTES.forEach((r) => {
      routesMap[r.id] = r;
    });
    await set(ref(database, "routes"), routesMap);
    
    // Seed operators
    const opsMap: Record<string, typeof DEFAULT_BUS_OPERATORS[number]> = {};
    DEFAULT_BUS_OPERATORS.forEach((o) => {
      opsMap[o.id] = o;
    });
    await set(ref(database, "busOperators"), opsMap);
    
    // Seed buses
    const busesMap: Record<string, typeof DEFAULT_BUSES[number]> = {};
    DEFAULT_BUSES.forEach((b) => {
      busesMap[b.id] = b;
    });
    await set(ref(database, "buses"), busesMap);

    // Seed mock RFID cards
    await set(ref(database, "cards"), DEFAULT_PASSENGERS);

    // Seed mock schedules (for today, tomorrow, and day after)
    const schedulesMap: Record<string, unknown> = {};
    const dates = [
      new Date().toISOString().split("T")[0],
      new Date(Date.now() + 86400000).toISOString().split("T")[0],
      new Date(Date.now() + 172800000).toISOString().split("T")[0],
    ];

    let schedIndex = 1;
    DEFAULT_BUSES.forEach((bus) => {
      dates.forEach((date) => {
        const route = routesMap[bus.routeId];
        const times = ["08:30", "12:00", "16:30"];
        times.forEach((time) => {
          const scheduleId = `sched-${schedIndex++}`;
          schedulesMap[scheduleId] = {
            id: scheduleId,
            busId: bus.id,
            routeId: bus.routeId,
            routeLabel: route ? `${route.from} → ${route.to}` : "",
            departureTime: time,
            date: date,
            fare: route ? Math.max(10, Math.round(route.distance * 3)) : 20,
            seats: {
              "A1": "available", "A2": "available", "A3": "available", "A4": "available",
              "B1": "available", "B2": "available", "B3": "available", "B4": "available",
              "C1": "available", "C2": "available", "C3": "available", "C4": "available",
              "D1": "available", "D2": "available", "D3": "available", "D4": "available",
            }
          };
        });
      });
    });
    
    await set(ref(database, "schedules"), schedulesMap);
    console.log("[Seed] Seeding completed successfully.");
  } catch (error) {
    console.error("[Seed] Error seeding database:", error);
  }
}
