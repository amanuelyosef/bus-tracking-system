import { NextRequest, NextResponse } from "next/server";
import { ref, update } from "firebase/database";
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
    const notifRef = ref(database, `notifications/${id}`);
    await update(notifRef, { read: true });

    return NextResponse.json({
      success: true,
      message: "Notification marked as read"
    });
  } catch (error) {
    console.error("[Notification Read API] Error:", error);
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 });
  }
}
