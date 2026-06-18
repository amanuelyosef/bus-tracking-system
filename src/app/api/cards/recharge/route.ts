import { NextRequest, NextResponse } from "next/server";
import { ref, get, update, set } from "firebase/database";
import { database, getUserIdFromRequest } from "@/lib/firebase";

export async function POST(req: NextRequest) {
  try {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { cardUid, amount } = await req.json();
    if (!cardUid || !amount) {
      return NextResponse.json({ success: false, error: "Card UID and amount are required" }, { status: 400 });
    }

    const cardRef = ref(database, `cards/${cardUid}`);
    const cardSnapshot = await get(cardRef);
    if (!cardSnapshot.exists()) {
      return NextResponse.json({ success: false, error: "Card not found" }, { status: 404 });
    }

    const card = cardSnapshot.val();
    const newBalance = card.balance + Number(amount);

    // Update card balance
    await update(cardRef, { balance: newBalance });

    // Update user balance
    const userRef = ref(database, `users/${userId}`);
    await update(userRef, { balance: newBalance });

    // Record transaction
    const transactionId = `TXN-${Date.now().toString(36).toUpperCase()}`;
    await set(ref(database, `transactions/${transactionId}`), {
      id: transactionId,
      userId,
      cardUid,
      amount: Number(amount),
      type: "recharge",
      gateway: "telebirr",
      status: "completed",
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      data: {
        card: {
          ...card,
          balance: newBalance,
        }
      }
    });
  } catch (error) {
    console.error("[Card Recharge API] Error:", error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
