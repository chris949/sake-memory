import "server-only";
import { headers } from "next/headers";
import { isPublicHost } from "@/lib/env";

/** いま開かれているのが、公開用(読むだけ)のアドレスかどうか。 */
export async function isPublicView(): Promise<boolean> {
  const headerList = await headers();
  return isPublicHost(headerList.get("x-forwarded-host") ?? headerList.get("host"));
}
