import { NextRequest, NextResponse } from "next/server";
import { ref, get } from "firebase/database";
import { database } from "@/lib/firebase";
import { seedDatabase } from "@/lib/firebase-seed";

export async function GET(req: NextRequest) {
  try {
    const from = req.nextUrl.searchParams.get("from");
    const to = req.nextUrl.searchParams.get("to");
    const date = req.nextUrl.searchParams.get("date");

    if (!from || !to) {
      return NextResponse.json({ success: false, error: "from and to are required" }, { status: 400 });
    }

    // Ensure database is seeded
    await seedDatabase();

    // Fetch routes to find matches
    const routesRef = ref(database, "routes");
    const routesSnapshot = await get(routesRef);
    const matchingRouteIds = new Set<string>();

    if (routesSnapshot.exists()) {
      routesSnapshot.forEach((child) => {
        const route = child.val();
        if (
          route.from?.toLowerCase() === from.toLowerCase() &&
          route.to?.toLowerCase() === to.toLowerCase()
        ) {
          matchingRouteIds.add(route.id);
        }
      });
    }

    // Fetch schedules and filter
    const schedulesRef = ref(database, "schedules");
    const schedulesSnapshot = await get(schedulesRef);
    const schedulesList: unknown[] = [];

    if (schedulesSnapshot.exists()) {
      // Fetch buses so we can join bus details
      const busesRef = ref(database, "buses");
      const busesSnapshot = await get(busesRef);
      const busesMap = busesSnapshot.exists() ? busesSnapshot.val() : {};

      schedulesSnapshot.forEach((child) => {
        const schedule = child.val();
        // Filter by route ID
        if (matchingRouteIds.has(schedule.routeId)) {
          // If date is provided, filter by date too
          if (!date || schedule.date === date) {
            // Join bus details
            const bus = busesMap[schedule.busId] || {};
            
            // Format availability info matching the expected frontend schema
            const seatsMap = schedule.seats || {};
            const availableCount = Object.values(seatsMap).filter(v => v === "available").length;
            
            schedulesList.push({
              ...schedule,
              seatsAvailable: availableCount,
              busDetails: bus,
            });
          }
        }
      });
    }

    return NextResponse.json({
      success: true,
      data: schedulesList
    });
  } catch (error) {
    console.error("[Schedules Search API] Error:", error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 500 });
  }
}
