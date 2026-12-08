/*
 * robots.txt(サイトが機械での読み取りについて示す希望)を読む。
 * 購入リンクのページを読みに行く前に確かめ、断られているページは読まない。
 */

type Rule = { allow: boolean; pattern: string };

/** robots.txt のパスの書き方(* と末尾の $)を正規表現にする。 */
function toRegExp(pattern: string): RegExp {
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

/**
 * そのパスを読んでよいかを返す。
 * 自分の名前(userAgent)向けの決まりがあればそれを、なければ全体(*)向けの決まりを使う。
 * 当てはまる決まりが複数あれば、長く一致したものを優先する(同じ長さなら許可)。
 */
export function isAllowedByRobots(robotsTxt: string, path: string, userAgent: string): boolean {
  const groups = new Map<string, Rule[]>();
  let agents: string[] = [];
  let inRules = false;

  for (const rawLine of robotsTxt.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (field === "user-agent") {
      // 決まりの行のあとに user-agent が来たら、新しいまとまりの始まり
      if (inRules) agents = [];
      inRules = false;
      agents.push(value.toLowerCase());
      if (!groups.has(value.toLowerCase())) groups.set(value.toLowerCase(), []);
    } else if (field === "allow" || field === "disallow") {
      inRules = true;
      // 空の Disallow は「制限なし」の意味
      if (!value) continue;
      for (const agent of agents)
        groups.get(agent)?.push({ allow: field === "allow", pattern: value });
    }
  }

  const name = userAgent.toLowerCase();
  const own = [...groups.keys()].find((agent) => agent !== "*" && name.includes(agent));
  const rules = groups.get(own ?? "*") ?? [];

  let best: Rule | null = null;
  for (const rule of rules) {
    if (!toRegExp(rule.pattern).test(path)) continue;
    if (
      !best ||
      rule.pattern.length > best.pattern.length ||
      (rule.pattern.length === best.pattern.length && rule.allow)
    ) {
      best = rule;
    }
  }
  return best?.allow ?? true;
}
