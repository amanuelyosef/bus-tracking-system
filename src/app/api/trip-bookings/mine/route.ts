import { NextRequest, NextResponse } from "next/server";
import { ref, get } from "firebase/database";
import { database, getUserIdFromRequest } from "@/lib/firebase";

export async function GET(req: NextRequest) {
  try {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const statusFilter = req.nextUrl.searchParams.get("status");
    const bookingsRef = ref(database, "bookings");
    const snapshot = await get(bookingsRef);

    const bookingsList: unknown[] = [];
    if (snapshot.exists()) {
      snapshot.forEach((child) => {
        const booking = child.val();
        if (booking.passengerId === userId) {
          if (!statusFilter || statusFilter === "all" || booking.status === statusFilter) {
            bookingsList.push(booking);
          }
        }
      });
    }

    // Sort newest first
    bookingsList.sort((a: any, b: any) => new Date(b.bookedAt).getTime() - new Date(a.bookedAt).getTime());

    return NextResponse.json({
      success: true,
      data: {
        items: bookingsList,
        total: bookingsList.length,
      }
    });
  } catch (error) {
    console.error("[Trip Bookings Mine API] Error:", error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
