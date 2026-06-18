import { NextRequest, NextResponse } from "next/server";
import { ref, set, get, update } from "firebase/database";
import { database, getUserIdFromRequest } from "@/lib/firebase";

export async function POST(req: NextRequest) {
  try {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { cardUid, initialBalance } = await req.json();
    if (!cardUid) {
      return NextResponse.json({ success: false, error: "Card UID is required" }, { status: 400 });
    }

    // Check if card is already registered
    const cardRef = ref(database, `cards/${cardUid}`);
    const cardSnapshot = await get(cardRef);
    if (cardSnapshot.exists()) {
      return NextResponse.json({ success: false, error: "RFID card already registered" }, { status: 400 });
    }

    const balance = initialBalance || 1000;

    const newCard = {
      _id: cardUid,
      cardUid,
      balance,
      status: "active",
      lastTapAt: null,
    };

    // Save card to Firebase
    await set(cardRef, newCard);

    // Map card to user profile
    const userRef = ref(database, `users/${userId}`);
    await update(userRef, {
      rfidCardUid: cardUid,
      balance: balance
    });

    return NextResponse.json({
      success: true,
      data: newCard
    }, { status: 201 });
  } catch (error) {
    console.error("[Card Register API] Error:", error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
