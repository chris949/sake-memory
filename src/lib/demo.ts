import type { Profile, PurchaseLink, Review, Sake } from "@/lib/types";

/** Supabase未設定のときに画面を確認するためのサンプル。銘柄名はすべて架空。 */

export const DEMO_USER: Profile = {
  id: "demo-user-1",
  display_name: "デモユーザー",
  avatar_url: null,
  is_admin: true,
  custom_name: null,
  show_avatar: true,
};

const authors = {
  a: { id: "demo-user-1", display_name: "デモユーザー", avatar_url: null },
  b: { id: "demo-user-2", display_name: "みずき", avatar_url: null },
  c: { id: "demo-user-3", display_name: "たくみ", avatar_url: null },
};

export const DEMO_REVIEWS: Review[] = [
  {
    id: "r1",
    sake_id: "demo-1",
    user_id: authors.b.id,
    rating: 5,
    body: "開けた瞬間に洋梨のような香り。口当たりはやわらかく、後味はすっと消える。冷やしてワイングラスで飲むのがおすすめ。",
    taste_x: 62,
    taste_y: 78,
    created_at: "2026-12-05T12:30:00Z",
    updated_at: "2026-12-05T12:30:00Z",
    author: authors.b,
  },
  {
    id: "r2",
    sake_id: "demo-1",
    user_id: authors.a.id,
    rating: 4,
    body: "香りは華やかだけど甘すぎない。刺身と合わせたらちょうどよかった。",
    taste_x: 48,
    taste_y: 70,
    created_at: "2026-12-02T10:00:00Z",
    updated_at: "2026-12-02T10:00:00Z",
    author: authors.a,
  },
  {
    id: "r3",
    sake_id: "demo-2",
    user_id: authors.c.id,
    rating: 4,
    body: "燗にすると化ける。米の旨みがしっかりあって、鍋のおともに最高。",
    taste_x: null,
    taste_y: null,
    created_at: "2026-12-04T11:15:00Z",
    updated_at: "2026-12-04T11:15:00Z",
    author: authors.c,
  },
  {
    id: "r4",
    sake_id: "demo-3",
    user_id: authors.a.id,
    rating: 3,
    body: "酸がしっかり。好みは分かれそうだけど、チーズと合わせると面白い。",
    taste_x: 30,
    taste_y: 35,
    created_at: "2026-11-28T13:40:00Z",
    updated_at: "2026-11-28T13:40:00Z",
    author: authors.a,
  },
  {
    id: "r5",
    sake_id: "demo-3",
    user_id: authors.b.id,
    rating: 5,
    body: "これは好き。常温で置いておくとどんどん味が開く。",
    taste_x: 25,
    taste_y: 20,
    created_at: "2026-11-30T09:05:00Z",
    updated_at: "2026-11-30T09:05:00Z",
    author: authors.b,
  },
];

const base = [
  {
    id: "demo-1",
    name: "月白 純米吟醸",
    brewery: "月白酒造",
    prefecture: "新潟県",
    created_at: "2026-12-02T09:50:00Z",
  },
  {
    id: "demo-2",
    name: "山霞 特別純米",
    brewery: "山霞醸造",
    prefecture: "長野県",
    created_at: "2026-12-04T11:00:00Z",
  },
  {
    id: "demo-3",
    name: "朝凪 生酛純米 無濾過生原酒",
    brewery: "朝凪酒造店",
    prefecture: "広島県",
    created_at: "2026-11-28T13:30:00Z",
  },
  {
    id: "demo-4",
    name: "雪灯り 純米大吟醸",
    brewery: "雪灯り酒造",
    prefecture: "秋田県",
    created_at: "2026-11-20T08:00:00Z",
  },
];

export const DEMO_SAKES: Sake[] = base
  .map((sake) => {
    const reviews = DEMO_REVIEWS.filter((r) => r.sake_id === sake.id);
    const latest = reviews
      .map((r) => r.created_at)
      .sort()
      .at(-1);
    return {
      ...sake,
      image_url: null,
      created_by: DEMO_USER.id,
      review_count: reviews.length,
      avg_rating: reviews.length
        ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
        : null,
      last_activity_at: latest && latest > sake.created_at ? latest : sake.created_at,
    };
  })
  .sort((a, b) => b.last_activity_at.localeCompare(a.last_activity_at));

export const DEMO_LINKS: PurchaseLink[] = [
  {
    id: "l1",
    sake_id: "demo-1",
    url: "https://example.com/shop/geppaku",
    title: "酒屋のオンラインショップ",
    created_by: DEMO_USER.id,
  },
  {
    id: "l2",
    sake_id: "demo-1",
    url: "https://example.org/items/123",
    title: null,
    created_by: authors.b.id,
  },
  {
    id: "l3",
    sake_id: "demo-2",
    url: "https://example.com/shop/yamagasumi",
    title: "蔵元直送",
    created_by: authors.c.id,
  },
];
