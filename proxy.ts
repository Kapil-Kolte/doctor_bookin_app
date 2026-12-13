import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Guards /staff: refreshes the Supabase session cookie and sends anyone
// not signed in to the login page. The database still checks staff
// membership on every query; this is only the front door.
export async function proxy(request: NextRequest) {
  const url = process.env.SUPABASE_URL;
  // Same rule as lib/supabase/server.ts: publishable key, or the older anon name.
  const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return new NextResponse("Server is not configured", { status: 500 });
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(toSet) {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const onLogin = request.nextUrl.pathname === "/staff/login";
  if (!user && !onLogin) {
    return NextResponse.redirect(new URL("/staff/login", request.url));
  }
  if (user && onLogin) {
    return NextResponse.redirect(new URL("/staff", request.url));
  }
  return response;
}

export const config = {
  matcher: ["/staff", "/staff/:path*"],
};
