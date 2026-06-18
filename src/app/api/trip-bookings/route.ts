import { NextRequest, NextResponse } from "next/server";
import { ref, set, get, update } from "firebase/database";
import { database, getUserIdFromRequest } from "@/lib/firebase";

export async function POST(req: NextRequest) {
  try {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      routeId,
      originStop,
      destinationStop,
      fare,
      estimatedDuration,
      congestionLevel,
      selectedRouteType,
    } = body;

    if (!originStop || !destinationStop || !fare) {
      return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
    }

    // Fetch user profile to check balance
    const userRef = ref(database, `users/${userId}`);
    const userSnapshot = await get(userRef);
    if (!userSnapshot.exists()) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }
    const user = userSnapshot.val();

    if (user.balance < fare) {
      return NextResponse.json({ success: false, error: "Insufficient balance" }, { status: 400 });
    }

    const bookingId = `TB-${Date.now().toString(36).toUpperCase()}`;
    const booking = {
      _id: bookingId,
      passengerId: userId,
      routeId: routeId || `route-${originStop}-${destinationStop}`,
      originStop,
      destinationStop,
      fare,
      estimatedDuration: estimatedDuration || 20,
      congestionLevel: congestionLevel || "low",
      selectedRouteType: selectedRouteType || "direct",
      status: "confirmed",
      bookedAt: new Date().toISOString(),
      cancelledAt: null,
      refundAmount: 0,
      paymentMethod: "card_balance",
    };

    // Save booking to Firebase under bookings/
    await set(ref(database, `bookings/${bookingId}`), booking);

    // Deduct balance from user profile
    const newBalance = user.balance - fare;
    await update(userRef, { balance: newBalance });

    // Update corresponding RFID card if present
    if (user.rfidCardUid) {
      await update(ref(database, `cards/${user.rfidCardUid}`), { balance: newBalance });
    }

    // Log a telemetry log event in the database under bus_logs
    const logId = `log-${Date.now()}`;
    await set(ref(database, `bus_logs/${logId}`), {
      event_type: "card_tap",
      card_uid: user.rfidCardUid || "RFID-A3F92B",
      passenger_count: 1,
      latitude: 9.0110,
      longitude: 38.7630,
      timestamp: Math.floor(Date.now() / 1000),
      bus_id: "AA-001",
    });

    return NextResponse.json({ success: true, data: booking }, { status: 201 });
  } catch (error) {
    console.error("[Trip Bookings POST API] Error:", error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
