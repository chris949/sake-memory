import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPublicHost, isSupabaseConfigured, supabasePublishableKey, supabaseUrl } from "@/lib/env";

// メンバーだけが使うページ。それ以外(一覧や銘柄のページ)は、ログインなしで読める。
const MEMBER_PATHS = ["/sakes/new", "/profile"];

/**
 * ログイン状態の更新と、メンバー用のページを開いたゲストの /login への誘導だけを行う。
 * データを守るのは各処理での確認とデータベース側の行レベルセキュリティ。
 */
export async function proxy(request: NextRequest) {
  // 公開用のアドレスは読むだけ。ログインやメンバー用のページは一覧へ送る
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (isPublicHost(host)) {
    const { pathname } = request.nextUrl;
    const memberOnly =
      /^\/(login|auth|profile)(\/|$)/.test(pathname) ||
      /^\/sakes\/(new|[^/]+\/edit)\/?$/.test(pathname);
    if (memberOnly) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  if (!isSupabaseConfigured) return response;

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const { pathname } = request.nextUrl;
  const needsLogin = MEMBER_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  if (!data?.claims && needsLogin) {
    const url = request.nextUrl.clone();
    // ログイン後に元のページへ戻れるよう、行き先を持たせる
    const destination = pathname + request.nextUrl.search;
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", destination);
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
