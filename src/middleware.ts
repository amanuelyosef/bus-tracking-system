import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

// Extend the JWT type to include our custom user properties.
declare module "next-auth/jwt" {
  interface JWT {
    role?: "admin" | "operator" | "passenger";
    id?: string;
    email?: string;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Retrieve the user token.
  // The secret matches NEXTAUTH_SECRET from environment variables.
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const isAdminPath = pathname.startsWith("/admin");
  const isOperatorPath = pathname.startsWith("/operator");
  // Match passenger pages, wallet pages, and rfid-wallet pages as requested.
  const isPassengerPath =
    pathname.startsWith("/passenger") ||
    pathname.startsWith("/wallet") ||
    pathname.startsWith("/rfid-wallet");

  // Check if target route is protected
  if (isAdminPath || isOperatorPath || isPassengerPath) {
    // If no session exists, redirect to login page with callbackUrl parameter
    if (!token) {
      const loginUrl = new URL("/auth/login", req.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }

    const userRole = token.role;

    // Admin authorization
    if (isAdminPath && userRole !== "admin") {
      return NextResponse.redirect(
        new URL("/auth/login?error=AccessDenied&requiredRole=admin", req.url)
      );
    }

    // Operator authorization
    if (isOperatorPath && userRole !== "operator") {
      return NextResponse.redirect(
        new URL("/auth/login?error=AccessDenied&requiredRole=operator", req.url)
      );
    }

    // Passenger authorization
    if (isPassengerPath && userRole !== "passenger") {
      return NextResponse.redirect(
        new URL("/auth/login?error=AccessDenied&requiredRole=passenger", req.url)
      );
    }
  }

  return NextResponse.next();
}

// Config to specify the matching paths for the middleware.
// Optimizes performance by only running middleware on protected routes.
export const config = {
  matcher: [
    "/admin/:path*",
    "/operator/:path*",
    "/passenger/:path*",
    "/wallet/:path*",
    "/rfid-wallet/:path*",
  ],
};
