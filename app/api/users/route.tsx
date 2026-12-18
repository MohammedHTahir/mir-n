import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";

export async function POST() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ user });
  } catch (e) {
    console.error("Error syncing user:", e);
    return NextResponse.json(
      { error: "Failed to initialize user profile" },
      { status: 500 }
    );
  }
}
