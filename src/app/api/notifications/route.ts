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
    const notificationsList: any[] = [];
    let unreadCount = 0;

    if (snapshot.exists()) {
      snapshot.forEach((child) => {
        const notif = child.val();
        if (notif.userId === userId || notif.audience === "all") {
          notificationsList.push({
            _id: child.key,
            ...notif,
          });
          if (!notif.read) {
            unreadCount++;
          }
        }
      });
    }

    // Sort newest first
    notificationsList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // If empty, return a welcome notification fallback
    if (notificationsList.length === 0) {
      const fallbacks = [
        {
          _id: "init-welcome",
          userId,
          title: "Welcome aboard!",
          message: "Welcome to SwiftRide Transit. Recharge your RFID wallet to get started.",
          type: "success",
          audience: "passenger",
          read: false,
          createdAt: new Date().toISOString(),
        }
      ];
      return NextResponse.json({
        success: true,
        data: {
          items: fallbacks,
          total: 1,
          unreadCount: 1,
          page: 1,
          totalPages: 1,
        }
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        items: notificationsList,
        total: notificationsList.length,
        unreadCount,
        page: 1,
        totalPages: 1,
      }
    });
  } catch (error) {
    console.error("[Notifications API] Error:", error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
