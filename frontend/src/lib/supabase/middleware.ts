import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function portalForRole(role: string | null | undefined): string {
  if (role === "platform_admin") return "/admin";
  if (role === "res_manager") return "/manager";
  return "/student";
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isProtected =
    pathname.startsWith("/student") ||
    pathname.startsWith("/manager") ||
    pathname.startsWith("/admin");

  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (user && (isProtected || pathname === "/login" || pathname === "/signup")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const role = profile?.role || "student";

    if (pathname === "/login" || pathname === "/signup") {
      const url = request.nextUrl.clone();
      url.pathname = portalForRole(role);
      return NextResponse.redirect(url);
    }

    if (pathname.startsWith("/admin") && role !== "platform_admin") {
      const url = request.nextUrl.clone();
      url.pathname = portalForRole(role);
      return NextResponse.redirect(url);
    }
    if (pathname.startsWith("/manager") && role !== "res_manager" && role !== "platform_admin") {
      const url = request.nextUrl.clone();
      url.pathname = portalForRole(role);
      return NextResponse.redirect(url);
    }
    if (pathname.startsWith("/student") && role !== "student") {
      const url = request.nextUrl.clone();
      url.pathname = portalForRole(role);
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
