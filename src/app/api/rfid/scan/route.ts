import { NextRequest, NextResponse } from "next/server";
import { ref, get, update, set } from "firebase/database";
import { database } from "@/lib/firebase";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { cardUid, fare } = body;

    if (!cardUid) {
      return NextResponse.json({ success: false, message: "RFID Card UID required" }, { status: 400 });
    }

    const cardRef = ref(database, `cards/${cardUid.toUpperCase()}`);
    const cardSnapshot = await get(cardRef);

    if (!cardSnapshot.exists()) {
      return NextResponse.json({ success: false, message: "Invalid RFID card" }, { status: 404 });
    }

    const card = cardSnapshot.val();
    const tripFare = fare || 15;

    if (card.balance < tripFare) {
      return NextResponse.json({
        success: false,
        message: `Insufficient balance. Current: ${card.balance} ETB, Required: ${tripFare} ETB. Please recharge.`,
      }, { status: 400 });
    }

    const balanceAfter = card.balance - tripFare;

    // Update card balance
    const lastTapAt = new Date().toISOString();
    await update(cardRef, {
      balance: balanceAfter,
      lastTapAt
    });

    // Find and update matching user profile if mapped
    const usersRef = ref(database, "users");
    const usersSnapshot = await get(usersRef);
    if (usersSnapshot.exists()) {
      usersSnapshot.forEach((child) => {
        const user = child.val();
        if (user.rfidCardUid?.toUpperCase() === cardUid.toUpperCase()) {
          update(ref(database, `users/${user.id}`), { balance: balanceAfter });
        }
      });
    }

    // Write log to bus_logs for real-time dashboard listeners
    const logId = `log-${Date.now()}`;
    const newLog = {
      event_type: "card_tap",
      card_uid: cardUid.toUpperCase(),
      passenger_count: 1,
      latitude: 9.0192,
      longitude: 38.7525,
      timestamp: Math.floor(Date.now() / 1000),
      bus_id: "AA-001",
      fare: tripFare,
      passenger_name: card.name || "RFID Rider",
    };
    await set(ref(database, `bus_logs/${logId}`), newLog);

    return NextResponse.json({
      success: true,
      message: "Fare deducted",
      data: {
        passenger: { name: card.name || "RFID Rider", email: card.email || "" },
        card: {
          cardUid,
          balanceBefore: card.balance,
          balanceAfter,
          fareDeducted: tripFare,
        },
      },
    });
  } catch (error) {
    console.error("[RFID Scan API] Error:", error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
