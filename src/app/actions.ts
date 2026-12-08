"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireUser } from "@/lib/auth";
import { findSakesByName, getSakeDetail, type SakeCandidate } from "@/lib/data";
import { notifyDiscord } from "@/lib/discord";
import { isSupabaseConfigured } from "@/lib/env";
import { safePath } from "@/lib/format";
import { detectImage, IMAGE_BUCKET, MAX_IMAGE_BYTES } from "@/lib/images";
import { fetchLinkPreview, parsePublicUrl, type LinkPreview } from "@/lib/ogp";
import { PREFECTURES } from "@/lib/prefectures";
import { lookupBrewery, type BreweryGuess } from "@/lib/sakenowa";
import { parseTaste } from "@/lib/taste";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/types";

const DEMO_ERROR = "デモ表示中は保存できません。Supabaseを設定すると投稿できるようになります。";
const SAVE_ERROR = "保存できませんでした。時間をおいてもう一度お試しください。";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** エラーで戻すときに、入力済みの内容をフォームへ送り返す。 */
function fail(error: string, formData: FormData, keys: string[]): ActionState {
  return {
    error,
    errorAt: Date.now(),
    values: Object.fromEntries(keys.map((key) => [key, text(formData, key)])),
  };
}

function parseReview(formData: FormData) {
  const rating = Number(text(formData, "rating"));
  const body = text(formData, "body");
  // 味わいの位置は任意。置いていなければ(または値がおかしければ)空として扱う
  const taste = parseTaste(text(formData, "taste_x"), text(formData, "taste_y"));
  return {
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null,
    body,
    taste: { taste_x: taste?.x ?? null, taste_y: taste?.y ?? null },
  };
}

// ---------------------------------------------------------------------------
// ログイン
// ---------------------------------------------------------------------------

export async function signInWithDiscord(formData: FormData) {
  const next = safePath(formData.get("next"));
  if (!isSupabaseConfigured) redirect(next);

  // ログイン後に戻るページを、Discordとの往復のあいだだけ覚えておく
  const cookieStore = await cookies();
  cookieStore.set("next_path", next, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });

  const supabase = await createClient();
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol = headerList.get("x-forwarded-proto") ?? "http";

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "discord",
    options: {
      redirectTo: `${protocol}://${host}/auth/callback`,
      // サーバーに参加しているかを確かめるための権限
      scopes: "guilds.members.read",
    },
  });
  if (error || !data.url) redirect("/login?error=auth");
  redirect(data.url);
}

export async function signOut() {
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  // ログアウトしても、読むことはできる
  redirect("/");
}

// ---------------------------------------------------------------------------
// プロフィール
// ---------------------------------------------------------------------------

const PROFILE_KEYS = ["custom_name", "show_avatar"];

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const stop = (error: string) => fail(error, formData, PROFILE_KEYS);
  if (!isSupabaseConfigured) return stop(DEMO_ERROR);

  const customName = text(formData, "custom_name");
  if (Array.from(customName).length > 30) {
    return stop("表示名は30文字以内で入力してください。");
  }

  const supabase = await createClient();
  // 変えられるのは自分の行の、表示名とアイコンの設定だけ(データベース側で判定)。
  // 画面に出す名前とアイコンは、この設定をもとにデータベース側で決まる。
  const { data, error } = await supabase
    .from("profiles")
    .update({
      custom_name: customName || null,
      show_avatar: formData.get("show_avatar") === "on",
    })
    .eq("id", user.id)
    .select("id");
  if (error || !data?.length) return stop(SAVE_ERROR);

  // 名前とアイコンは、ヘッダーにも各ページのレビューにも出ている
  revalidatePath("/", "layout");
  return { doneAt: Date.now() };
}

// ---------------------------------------------------------------------------
// 登録フォームの補助
// ---------------------------------------------------------------------------

export type LinkSuggestion = LinkPreview & { brewerySource: BreweryGuess["source"] | null };

/** 貼られたURLのページを読む。蔵元がページに載っていなければ、商品名から引いて補う。 */
export async function previewLink(url: string): Promise<LinkSuggestion | null> {
  await requireUser();
  const preview = await fetchLinkPreview(url);
  if (!preview) return null;
  const guess = preview.title ? await lookupBrewery(preview.title) : null;
  if (preview.brewery) {
    // ページの記載が略称(「赤武」)で、さけのわデータが正式な名前(「赤武酒造」)のときは、正式な名前を使う
    const fuller = guess?.brewery?.includes(preview.brewery) ? guess.brewery : null;
    return {
      ...preview,
      brewery: fuller ?? preview.brewery,
      prefecture: preview.prefecture ?? guess?.prefecture ?? null,
      brewerySource: fuller && fuller !== preview.brewery ? "sakenowa" : "page",
    };
  }
  if (!guess) return { ...preview, brewerySource: null };
  return {
    ...preview,
    brewery: guess.brewery,
    // ページに都道府県だけ載っていたら、そちらを優先する
    prefecture: preview.prefecture ?? guess.prefecture,
    brewerySource: guess.source,
  };
}

/** 銘柄名から蔵元と都道府県の候補を引く(リンクなしの登録や、編集のとき)。 */
export async function suggestBrewery(name: string): Promise<BreweryGuess | null> {
  await requireUser();
  return lookupBrewery(name.slice(0, 100));
}

export async function searchSakes(query: string): Promise<SakeCandidate[]> {
  return findSakesByName(query);
}

/** 登録済みの銘柄の購入リンクから、画像の候補を集める(編集画面で選び直すとき)。 */
export async function findLinkImages(sakeId: string): Promise<string[]> {
  await requireUser();
  const detail = await getSakeDetail(sakeId);
  if (!detail) return [];

  const previews = await Promise.all(
    detail.links.slice(0, 3).map((link) => fetchLinkPreview(link.url)),
  );
  return [...new Set(previews.flatMap((preview) => preview?.images ?? []))].slice(0, 12);
}

export type UploadResult = { url: string } | { error: string };

/** 銘柄の写真を保存して、表示用のURLを返す。銘柄に結びつくのは、フォームを保存したとき。 */
export async function uploadSakeImage(formData: FormData): Promise<UploadResult> {
  const user = await requireUser();
  if (!isSupabaseConfigured) return { error: DEMO_ERROR };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "写真を選んでください。" };
  if (file.size > MAX_IMAGE_BYTES) {
    return { error: "写真が大きすぎます。別の写真でお試しください。" };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = detectImage(bytes);
  if (!kind)
    return { error: "この形式の画像は使えません。JPEG・PNG・WebP の写真を選んでください。" };

  const supabase = await createClient();
  // 置けるのは自分のIDのフォルダの中だけ(データベース側で判定)
  const path = `${user.id}/${crypto.randomUUID()}.${kind.ext}`;
  const bucket = supabase.storage.from(IMAGE_BUCKET);
  const { error } = await bucket.upload(path, bytes, {
    contentType: kind.contentType,
    cacheControl: "31536000",
  });
  if (error) return { error: "写真を保存できませんでした。時間をおいてもう一度お試しください。" };

  return { url: bucket.getPublicUrl(path).data.publicUrl };
}

// ---------------------------------------------------------------------------
// 銘柄
// ---------------------------------------------------------------------------

const SAKE_KEYS = ["body"];

/** 銘柄そのものの項目(名前・蔵元・都道府県・画像)を確かめる。問題があれば文面を返す。 */
function parseSakeFields(formData: FormData) {
  const name = text(formData, "name");
  const brewery = text(formData, "brewery");
  const prefecture = text(formData, "prefecture");
  const imageInput = text(formData, "image_url");
  const image = imageInput ? parsePublicUrl(imageInput) : null;

  let error: string | null = null;
  if (!name) error = "銘柄名を入力してください。";
  else if (name.length > 100) error = "銘柄名は100文字以内で入力してください。";
  else if (brewery.length > 100) error = "蔵元は100文字以内で入力してください。";
  else if (prefecture && !PREFECTURES.includes(prefecture)) {
    error = "都道府県を選び直してください。";
  }
  return {
    error,
    imageInvalid: imageInput !== "" && !image,
    fields: {
      name,
      brewery: brewery || null,
      prefecture: prefecture || null,
      image_url: image?.toString() ?? null,
    },
  };
}

export async function createSake(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const stop = (error: string) => fail(error, formData, SAKE_KEYS);
  if (!isSupabaseConfigured) return stop(DEMO_ERROR);

  // 画像のURLはページから自動で入る値なので、使えないものは黙って外す
  const { error: fieldError, fields } = parseSakeFields(formData);
  const { name, image_url: imageUrl } = fields;
  const linkInput = text(formData, "url");
  const review = parseReview(formData);

  if (fieldError) return stop(fieldError);
  const link = linkInput ? parsePublicUrl(linkInput) : null;
  if (linkInput && !link) {
    return stop("購入リンクは https:// から始まるURLを入力してください。");
  }
  const hasReview = review.body !== "" || review.rating !== null;
  if (hasReview && review.rating === null) {
    return stop("レビューを書くときは、評価も選んでください。");
  }
  if (hasReview && review.body === "") {
    return stop(
      "レビューを書くときは、感想も入力してください。評価だけを外すには、同じお猪口をもう一度押します。",
    );
  }
  if (review.body.length > 2000) {
    return stop("感想は2000文字以内で入力してください。");
  }

  const supabase = await createClient();
  const { data: sake, error } = await supabase
    .from("sakes")
    .insert({ ...fields, created_by: user.id })
    .select("id")
    .single();
  if (error || !sake) return stop(SAVE_ERROR);

  // 銘柄は登録できたので、ここから先の失敗は銘柄のページで知らせる
  const failed: string[] = [];
  if (link) {
    const { error: linkError } = await supabase.from("purchase_links").insert({
      sake_id: sake.id,
      url: link.toString(),
      title: text(formData, "link_title").slice(0, 100) || null,
      created_by: user.id,
    });
    if (linkError) failed.push("link");
  }
  let reviewSaved = false;
  if (hasReview) {
    const { error: reviewError } = await supabase.from("reviews").insert({
      sake_id: sake.id,
      user_id: user.id,
      rating: review.rating,
      body: review.body,
      ...review.taste,
    });
    if (reviewError) failed.push("review");
    else reviewSaved = true;
  }

  after(() =>
    notifyDiscord({
      sakeId: sake.id,
      sakeName: name,
      imageUrl,
      authorName: user.display_name,
      authorAvatarUrl: user.avatar_url,
      review: reviewSaved ? { rating: review.rating!, body: review.body } : undefined,
    }),
  );

  revalidatePath("/");
  redirect(
    failed.length > 0 ? `/sakes/${sake.id}?unsaved=${failed.join(",")}` : `/sakes/${sake.id}`,
  );
}

export async function updateSake(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const stop = (error: string) => fail(error, formData, []);
  if (!isSupabaseConfigured) return stop(DEMO_ERROR);

  const sakeId = text(formData, "sake_id");
  const { error: fieldError, imageInvalid, fields } = parseSakeFields(formData);
  if (fieldError) return stop(fieldError);
  if (imageInvalid) {
    return stop(
      "画像のURLは https:// から始まるURLを入力してください。空にすると画像なしになります。",
    );
  }

  const supabase = await createClient();
  // 直せるのは登録した本人か管理者だけ(データベース側で判定)
  const { data, error } = await supabase.from("sakes").update(fields).eq("id", sakeId).select("id");
  if (error) return stop(SAVE_ERROR);
  if (!data?.length) {
    return stop("この銘柄を直せるのは、登録した人か管理者だけです。");
  }

  revalidatePath("/");
  revalidatePath(`/sakes/${sakeId}`);
  redirect(`/sakes/${sakeId}`);
}

export async function deleteSake(formData: FormData) {
  await requireUser();
  if (!isSupabaseConfigured) return;

  const supabase = await createClient();
  // 消せるのは登録した本人か管理者だけ(データベース側で判定)
  await supabase.from("sakes").delete().eq("id", text(formData, "sake_id"));
  revalidatePath("/");
  redirect("/");
}

// ---------------------------------------------------------------------------
// 購入リンク
// ---------------------------------------------------------------------------

const LINK_KEYS = ["url", "title"];

export async function addLink(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const stop = (error: string) => fail(error, formData, LINK_KEYS);
  if (!isSupabaseConfigured) return stop(DEMO_ERROR);

  const sakeId = text(formData, "sake_id");
  const link = parsePublicUrl(text(formData, "url"));
  if (!link) return stop("購入リンクは https:// から始まるURLを入力してください。");

  let title = text(formData, "title").slice(0, 100);
  if (!title) {
    title = (await fetchLinkPreview(link.toString()))?.siteName ?? "";
  }

  const supabase = await createClient();
  const { error } = await supabase.from("purchase_links").insert({
    sake_id: sakeId,
    url: link.toString(),
    title: title || null,
    created_by: user.id,
  });
  if (error) return stop(SAVE_ERROR);

  revalidatePath(`/sakes/${sakeId}`);
  return { doneAt: Date.now() };
}

export async function deleteLink(formData: FormData) {
  await requireUser();
  if (!isSupabaseConfigured) return;

  const supabase = await createClient();
  await supabase.from("purchase_links").delete().eq("id", text(formData, "link_id"));
  revalidatePath(`/sakes/${text(formData, "sake_id")}`);
}

// ---------------------------------------------------------------------------
// レビュー
// ---------------------------------------------------------------------------

const REVIEW_KEYS = ["body"];

export async function saveReview(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const stop = (error: string) => fail(error, formData, REVIEW_KEYS);
  if (!isSupabaseConfigured) return stop(DEMO_ERROR);

  const sakeId = text(formData, "sake_id");
  const reviewId = text(formData, "review_id");
  const { rating, body, taste } = parseReview(formData);
  if (rating === null) return stop("評価を選んでください。");
  if (!body) return stop("感想を入力してください。");
  if (body.length > 2000) return stop("感想は2000文字以内で入力してください。");

  const supabase = await createClient();

  if (reviewId) {
    // 直せるのは書いた本人か管理者だけ(データベース側で判定)
    const { data, error } = await supabase
      .from("reviews")
      .update({ rating, body, ...taste, updated_at: new Date().toISOString() })
      .eq("id", reviewId)
      .select("id");
    if (error || !data?.length) return stop(SAVE_ERROR);
  } else {
    const { data: sake } = await supabase
      .from("sakes")
      .select("id, name, image_url")
      .eq("id", sakeId)
      .maybeSingle();
    if (!sake) {
      return stop("この銘柄は削除された可能性があります。銘柄一覧から選び直してください。");
    }

    const { error } = await supabase
      .from("reviews")
      .insert({ sake_id: sakeId, user_id: user.id, rating, body, ...taste });
    if (error) return stop(SAVE_ERROR);

    after(() =>
      notifyDiscord({
        sakeId,
        sakeName: sake.name,
        imageUrl: sake.image_url,
        authorName: user.display_name,
        authorAvatarUrl: user.avatar_url,
        review: { rating, body },
      }),
    );
  }

  revalidatePath("/");
  revalidatePath(`/sakes/${sakeId}`);
  return { doneAt: Date.now() };
}

export async function deleteReview(formData: FormData) {
  await requireUser();
  if (!isSupabaseConfigured) return;

  const supabase = await createClient();
  await supabase.from("reviews").delete().eq("id", text(formData, "review_id"));
  revalidatePath("/");
  revalidatePath(`/sakes/${text(formData, "sake_id")}`);
}
