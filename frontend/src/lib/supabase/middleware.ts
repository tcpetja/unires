import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function portalForRole(role: string | null | undefined): string {
  if (role === "platform_admin") return "/admin";
  if (role === "res_manager") return "/manager";
  return "/student";
}

function isPathAllowedForRole(pathname: string, role: string): boolean {
  if (pathname.startsWith("/admin")) return role === "platform_admin";
  if (pathname.startsWith("/manager")) return role === "res_manager" || role === "platform_admin";
  if (pathname.startsWith("/student")) return role === "student";
  return true;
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
    pathname.startsWith("/admin") ||
    pathname.startsWith("/profile");

  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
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
      const nextParam = request.nextUrl.searchParams.get("next");
      const url = request.nextUrl.clone();
      url.search = "";
      if (nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") && isPathAllowedForRole(nextParam, role)) {
        const [targetPath, targetQuery] = nextParam.split("?");
        url.pathname = targetPath;
        if (targetQuery) url.search = `?${targetQuery}`;
      } else {
        url.pathname = portalForRole(role);
      }
      return NextResponse.redirect(url);
    }

    if (!isPathAllowedForRole(pathname, role)) {
      const url = request.nextUrl.clone();
      url.pathname = portalForRole(role);
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
