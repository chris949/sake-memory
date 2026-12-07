-- 読むだけならログイン不要にする。あわせて、アプリ内で表示名とアイコンの表示を選べるようにする。
--
--   ログインなし(ゲスト): 銘柄・購入リンク・レビューを読む
--   ログイン済み(サーバーのメンバー): 上に加えて投稿、自分の投稿の編集・削除、プロフィールの設定
--   管理者: 上に加えて、他の人の投稿の編集・削除

-- ---------------------------------------------------------------------------
-- プロフィール: Discordから来た値と、本人が選んだ設定を分けて持つ
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column discord_name text,
  add column discord_avatar_url text,
  add column custom_name text check (char_length(btrim(custom_name)) between 1 and 30),
  add column show_avatar boolean not null default true;

update public.profiles
set discord_name = display_name,
    discord_avatar_url = avatar_url;

-- 画面に出す値(display_name, avatar_url)は、ここで設定から決める。
-- ゲストに見せるのはこの2つだけなので、アイコンを隠した人の画像URLは外に出ない。
create function public.apply_profile_settings()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.custom_name := nullif(btrim(new.custom_name), '');
  new.display_name := coalesce(new.custom_name, new.discord_name, new.display_name);
  new.avatar_url := case when new.show_avatar then new.discord_avatar_url end;
  return new;
end;
$$;

create trigger apply_profile_settings
before insert or update on public.profiles
for each row execute function public.apply_profile_settings();

-- 本人が変えられるのは、表示名とアイコンの表示だけ
create policy "self edits profile settings" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

grant update (custom_name, show_avatar) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 読む: だれでも(書く・直す・消すの決まりは 0001 のまま)
-- ---------------------------------------------------------------------------

drop policy "members read profiles" on public.profiles;
drop policy "members read sakes" on public.sakes;
drop policy "members read links" on public.purchase_links;
drop policy "members read reviews" on public.reviews;

create policy "anyone reads profiles" on public.profiles
  for select to anon, authenticated using (true);
create policy "anyone reads sakes" on public.sakes
  for select to anon, authenticated using (true);
create policy "anyone reads links" on public.purchase_links
  for select to anon, authenticated using (true);
create policy "anyone reads reviews" on public.reviews
  for select to anon, authenticated using (true);

-- プロフィールは、見せてよい列だけを許可する。
-- DiscordのIDや元の名前・アイコンは、本人にも他の人にもAPIからは見せない(管理者かどうかは画面の出し分けに使う)。
revoke select on public.profiles from authenticated;
grant select (id, display_name, avatar_url) on public.profiles to anon;
grant select (id, display_name, avatar_url, is_admin, custom_name, show_avatar)
  on public.profiles to authenticated;

grant select on public.sakes, public.purchase_links, public.reviews, public.sake_summaries to anon;
