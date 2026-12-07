import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

/*
 * 構成の決まりごと(守られているかを lint で確かめる)
 *
 *   app(画面・Server Actions) → components(部品) → lib(データとロジック)
 *
 * - 依存は上の矢印の向きだけ。lib は画面や部品を知らない。
 * - データベースに触れるのは lib と Server Actions(src/app/actions.ts)だけ。
 *   画面と部品は lib/data か Server Actions を通す。
 * - Supabase のライブラリを直接使うのは lib/supabase と proxy.ts だけ。
 * - 行レベルセキュリティを無視できる createAdminClient は、ログイン処理(src/app/auth)専用。
 *
 * no-restricted-imports は、同じファイルに当たる設定があると後のもので上書きされる。
 * そのため、場所ごとに必要な禁止をすべて組み立てて1回で渡している。
 */

const RELATIVE_PARENT = {
  group: ["../*"],
  message: "親フォルダへの相対パスではなく「@/…」で書いてください。",
};
const SUPABASE_PACKAGES = {
  group: ["@supabase/*"],
  message: "Supabase のライブラリは src/lib/supabase の中だけで使います。",
};
const DB_CLIENT = {
  group: ["@/lib/supabase/*"],
  message:
    "ここからデータベースに直接つながず、src/lib/data か Server Actions(src/app/actions.ts)を通してください。",
};
const ADMIN_CLIENT = {
  group: ["@/lib/supabase/*"],
  importNames: ["createAdminClient"],
  message:
    "createAdminClient は行レベルセキュリティを無視します。使えるのは src/app/auth の中だけです。",
};
const UPPER_LAYERS = {
  group: ["@/app/*", "@/components/*"],
  message: "lib は画面(app)や部品(components)に依存させません。",
};
const APP_FROM_COMPONENTS = {
  group: ["@/app/*", "!@/app/actions"],
  message: "部品から画面のファイルを読み込みません(Server Actions の @/app/actions だけ可)。",
};

const restrict = (files, patterns, ignores = []) => ({
  files,
  ignores,
  rules: { "no-restricted-imports": ["error", { patterns }] },
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // lib: データとロジック
  restrict(
    ["src/lib/**"],
    [RELATIVE_PARENT, UPPER_LAYERS, SUPABASE_PACKAGES, ADMIN_CLIENT],
    ["src/lib/supabase/**"],
  ),
  restrict(["src/lib/supabase/**"], [RELATIVE_PARENT, UPPER_LAYERS]),

  // components: 部品
  restrict(
    ["src/components/**"],
    [RELATIVE_PARENT, APP_FROM_COMPONENTS, SUPABASE_PACKAGES, DB_CLIENT],
  ),

  // app: 画面(Server Actions とログイン処理は下で別に決める)
  restrict(
    ["src/app/**"],
    [RELATIVE_PARENT, SUPABASE_PACKAGES, DB_CLIENT],
    ["src/app/actions.ts", "src/app/auth/**"],
  ),
  restrict(["src/app/actions.ts"], [RELATIVE_PARENT, SUPABASE_PACKAGES, ADMIN_CLIENT]),
  restrict(["src/app/auth/**"], [RELATIVE_PARENT, SUPABASE_PACKAGES]),

  // proxy.ts: セッション更新のために Supabase を直接使う
  restrict(["src/proxy.ts"], [RELATIVE_PARENT, UPPER_LAYERS]),

  // 整形は Prettier に任せる(整形とぶつかる lint の規則を切る)
  prettier,

  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
