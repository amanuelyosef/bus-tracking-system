import { NextRequest, NextResponse } from "next/server";
import { ref, get } from "firebase/database";
import { database, getUserIdFromRequest } from "@/lib/firebase";

export async function GET(req: NextRequest) {
  try {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const notificationsRef = ref(database, "notifications");
    const snapshot = await get(notificationsRef);
    let count = 0;

    if (snapshot.exists()) {
      snapshot.forEach((child) => {
        const notif = child.val();
        if ((notif.userId === userId || notif.audience === "all") && !notif.read) {
          count++;
        }
      });
    } else {
      // Default fallback count
      count = 1;
    }

    return NextResponse.json({
      success: true,
      data: { count }
    });
  } catch (error) {
    console.error("[Notifications Unread Count API] Error:", error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
