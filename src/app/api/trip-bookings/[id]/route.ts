import { NextRequest, NextResponse } from "next/server";
import { ref, get } from "firebase/database";
import { database } from "@/lib/firebase";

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

    return NextResponse.json({
      success: true,
      data: snapshot.val()
    });
  } catch (error) {
    console.error("[Booking GET API] Error:", error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
