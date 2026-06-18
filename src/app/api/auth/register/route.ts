import { NextRequest, NextResponse } from "next/server";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { ref, set } from "firebase/database";
import { auth, database } from "@/lib/firebase";

export async function POST(req: NextRequest) {
  try {
    const { name, email, password, role, phone } = await req.json();
    if (!email || !password || !name) {
      return NextResponse.json({ success: false, message: "Name, email, and password are required" }, { status: 400 });
    }

    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const firebaseUser = userCredential.user;

    // Update display name
    await updateProfile(firebaseUser, { displayName: name });

    const userProfile = {
      id: firebaseUser.uid,
      name,
      email,
      role: role || "passenger",
      phone: phone || "",
      balance: 1000, // Default demo balance
      isVerified: true
    };

    // Save profile to database
    await set(ref(database, `users/${firebaseUser.uid}`), userProfile);

    return NextResponse.json({
      success: true,
      data: {
        id: firebaseUser.uid
      }
    }, { status: 201 });
  } catch (error) {
    console.error("[Register API] Error:", error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 400 });
  }
}
