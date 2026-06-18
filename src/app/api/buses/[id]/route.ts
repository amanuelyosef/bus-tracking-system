import { NextRequest, NextResponse } from "next/server";
import { ref, get } from "firebase/database";
import { database } from "@/lib/firebase";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const busRef = ref(database, `buses/${id}`);
    const snapshot = await get(busRef);

    if (!snapshot.exists()) {
      return NextResponse.json({ success: false, message: "Bus not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: snapshot.val()
    });
  } catch (error) {
    console.error("[Single Bus API] Error:", error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
