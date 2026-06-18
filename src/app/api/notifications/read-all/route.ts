import { NextRequest, NextResponse } from "next/server";
import { ref, get, update } from "firebase/database";
import { database, getUserIdFromRequest } from "@/lib/firebase";

export async function PATCH(req: NextRequest) {
  try {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const notificationsRef = ref(database, "notifications");
    const snapshot = await get(notificationsRef);

    if (snapshot.exists()) {
      const updates: Record<string, any> = {};
      snapshot.forEach((child) => {
        const notif = child.val();
        if (notif.userId === userId || notif.audience === "all") {
          updates[`notifications/${child.key}/read`] = true;
        }
      });
      await update(ref(database), updates);
    }

    return NextResponse.json({
      success: true,
      message: "All notifications marked as read"
    });
  } catch (error) {
    console.error("[Notifications Read All API] Error:", error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
