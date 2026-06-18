import { NextRequest, NextResponse } from "next/server";
import { ref, get, update } from "firebase/database";
import { database, getUserIdFromRequest } from "@/lib/firebase";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const bookingRef = ref(database, `bookings/${id}`);
    const bookingSnapshot = await get(bookingRef);

    if (!bookingSnapshot.exists()) {
      return NextResponse.json({ success: false, error: "Booking not found" }, { status: 404 });
    }

    const booking = bookingSnapshot.val();
    if (booking.passengerId !== userId) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    if (booking.status === "cancelled" || booking.status === "refunded") {
      return NextResponse.json({ success: false, error: "Booking is already cancelled" }, { status: 400 });
    }

    // Update booking status to refunded
    const cancelledAt = new Date().toISOString();
    await update(bookingRef, {
      status: "refunded",
      cancelledAt: cancelledAt,
      refundAmount: booking.fare
    });

    // Refund passenger
    const userRef = ref(database, `users/${userId}`);
    const userSnapshot = await get(userRef);
    if (userSnapshot.exists()) {
      const user = userSnapshot.val();
      const newBalance = user.balance + booking.fare;
      await update(userRef, { balance: newBalance });

      // Update card balance too
      if (user.rfidCardUid) {
        await update(ref(database, `cards/${user.rfidCardUid}`), { balance: newBalance });
      }
    }

    return NextResponse.json({
      success: true,
      message: "Trip cancelled and refunded successfully"
    });
  } catch (error) {
    console.error("[Booking Cancel API] Error:", error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
