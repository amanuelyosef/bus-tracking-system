import { NextRequest, NextResponse } from "next/server";
import { signInWithEmailAndPassword } from "firebase/auth";
import { ref, get, set } from "firebase/database";
import { auth, database } from "@/lib/firebase";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ success: false, message: "Email and password are required" }, { status: 400 });
    }

    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const firebaseUser = userCredential.user;
    const token = await firebaseUser.getIdToken();

    // Fetch user profile from database
    const userRef = ref(database, `users/${firebaseUser.uid}`);
    const userSnapshot = await get(userRef);
    let userProfile = userSnapshot.exists() ? userSnapshot.val() : null;

    if (!userProfile) {
      // Fallback/Create user profile if not present
      userProfile = {
        id: firebaseUser.uid,
        email: firebaseUser.email || email,
        name: firebaseUser.displayName || email.split("@")[0],
        role: "passenger",
        balance: 1000,
        isVerified: true
      };
      await set(userRef, userProfile);
    }

    return NextResponse.json({
      success: true,
      data: {
        token,
        user: userProfile
      }
    });
  } catch (error) {
    console.error("[Login API] Error:", error);
    return NextResponse.json({ success: false, message: (error as Error).message }, { status: 400 });
  }
}
