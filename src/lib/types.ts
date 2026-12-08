export type Profile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  is_admin: boolean;
  /** 本人が決めた表示名。空ならDiscordでの名前を使う。 */
  custom_name: string | null;
  /** Discordのアイコンを表示するか。 */
  show_avatar: boolean;
};

export type Author = Pick<Profile, "id" | "display_name" | "avatar_url">;

export type Sake = {
  id: string;
  name: string;
  brewery: string | null;
  prefecture: string | null;
  image_url: string | null;
  created_by: string;
  created_at: string;
  review_count: number;
  avg_rating: number | null;
  last_activity_at: string;
};

export type PurchaseLink = {
  id: string;
  sake_id: string;
  url: string;
  title: string | null;
  created_by: string;
};

export type Review = {
  id: string;
  sake_id: string;
  user_id: string;
  rating: number;
  body: string;
  /** 味わいの位置(任意)。横 0=辛口〜100=甘口、縦 0=スッキリ〜100=華やか。置いていなければ両方 null。 */
  taste_x: number | null;
  taste_y: number | null;
  created_at: string;
  updated_at: string;
  author: Author;
};

export type SakeDetail = {
  sake: Sake;
  links: PurchaseLink[];
  reviews: Review[];
};

export type ActionState = {
  error?: string;
  /** エラーが出た時刻。同じ文面のエラーが続いても読み上げ直させるために使う。 */
  errorAt?: number;
  /** エラーで戻すとき、入力済みの内容を消さないために送り返す値。 */
  values?: Record<string, string>;
  /** 成功するたびに変わる値。フォームの入力を初期化する合図に使う。 */
  doneAt?: number;
};
