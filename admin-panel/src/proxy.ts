import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // api/media/upload authenticates itself: keeping it out of the proxy avoids the proxy's 10 MB body buffer (videos allow 50 MB).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/media/upload|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
