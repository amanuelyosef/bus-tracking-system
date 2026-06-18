import { NextResponse } from "next/server";
import { ref, get } from "firebase/database";
import { database } from "@/lib/firebase";
import { seedDatabase } from "@/lib/firebase-seed";

export async function GET() {
  try {
    // Automatically seed database if empty
    await seedDatabase();

    const busesRef = ref(database, "buses");
    const snapshot = await get(busesRef);

    const busesList: unknown[] = [];
    if (snapshot.exists()) {
      snapshot.forEach((child) => {
        busesList.push(child.val());
      });
    }

    return NextResponse.json({
      success: true,
      data: busesList
    });
  } catch (error) {
    console.error("[Buses API] Error:", error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
