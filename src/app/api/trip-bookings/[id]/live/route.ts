import { NextRequest, NextResponse } from "next/server";
import { ref, get } from "firebase/database";
import { database } from "@/lib/firebase";
import { STATIONS } from "@/constants/addis-ababa-routes";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const bookingRef = ref(database, `bookings/${id}`);
    const snapshot = await get(bookingRef);

    if (!snapshot.exists()) {
      return NextResponse.json({ success: false, error: "Booking not found" }, { status: 404 });
    }

    const booking = snapshot.val();
    
    // Find stations matching origin and destination
    const fromStation = Object.values(STATIONS).find((s) => s.name === booking.originStop) || STATIONS.MESKEL_SQ;
    const toStation = Object.values(STATIONS).find((s) => s.name === booking.destinationStop) || STATIONS.MEGENAGNA;

    // Create a mock route path between them
    const routePath: [number, number][] = [
      [fromStation.lat, fromStation.lng],
      [(fromStation.lat * 0.7 + toStation.lat * 0.3), (fromStation.lng * 0.7 + toStation.lng * 0.3)],
      [(fromStation.lat * 0.4 + toStation.lat * 0.6), (fromStation.lng * 0.4 + toStation.lng * 0.6)],
      [toStation.lat, toStation.lng],
    ];

    // Current position of the bus is simulated at the halfway mark
    const busLat = (fromStation.lat + toStation.lat) / 2;
    const busLng = (fromStation.lng + toStation.lng) / 2;

    const liveSnapshot = {
      bookingId: id,
      status: booking.status,
      from: booking.originStop,
      to: booking.destinationStop,
      bus: {
        id: "AA-001",
        lat: busLat,
        lng: busLng,
        speed: 28,
        heading: 45,
        progress: 50,
      },
      routePath,
      nearbyBuses: [
        { id: "AA-008", lat: busLat + 0.005, lng: busLng - 0.005, speed: 32, status: "online" },
        { id: "AA-012", lat: busLat - 0.008, lng: busLng + 0.008, speed: 0, status: "offline" }
      ],
      etaMinutes: 12,
      nearDestination: false,
    };

    return NextResponse.json({
      success: true,
      data: liveSnapshot
    });
  } catch (error) {
    console.error("[Booking Live API] Error:", error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
