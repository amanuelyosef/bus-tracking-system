import { NextRequest, NextResponse } from "next/server";
import { ref, get } from "firebase/database";
import { database, getUserIdFromRequest } from "@/lib/firebase";

export async function GET(req: NextRequest) {
  try {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const userRef = ref(database, `users/${userId}`);
    const snapshot = await get(userRef);

    if (!snapshot.exists()) {
      return NextResponse.json({ success: false, message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: snapshot.val()
    });
  } catch (error) {
    console.error("[Users Me API] Error:", error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 400 });
  }
}
