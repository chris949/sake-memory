-- Sake Memory: 初期スキーマ
-- Supabase の SQL Editor に貼り付けて実行するか、`supabase db push` で適用します。

-- ---------------------------------------------------------------------------
-- テーブル
-- ---------------------------------------------------------------------------

-- Discordサーバーのメンバーだけが行を持つ。行の作成・更新はサーバー側(secret key)のみ。
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  discord_id text not null unique,
  display_name text not null,
  avatar_url text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.sakes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  brewery text check (char_length(brewery) <= 100),
  prefecture text check (char_length(prefecture) <= 10),
  image_url text check (image_url ~ '^https?://'),
  created_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);

-- 同じ銘柄でも販売店ごとにURLが違うので、銘柄とは別に持つ。
create table public.purchase_links (
  id uuid primary key default gen_random_uuid(),
  sake_id uuid not null references public.sakes (id) on delete cascade,
  url text not null check (url ~ '^https?://' and char_length(url) <= 2000),
  title text check (char_length(title) <= 100),
  created_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  sake_id uuid not null references public.sakes (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id),
  rating smallint not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index purchase_links_sake_id_idx on public.purchase_links (sake_id);
create index reviews_sake_id_idx on public.reviews (sake_id, created_at desc);
create index reviews_created_at_idx on public.reviews (created_at desc);

-- ---------------------------------------------------------------------------
-- 権限判定の関数
-- ---------------------------------------------------------------------------

create function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()));
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and is_admin
  );
$$;

-- ---------------------------------------------------------------------------
-- 一覧用のビュー(レビュー件数・平均・最終更新)
-- ---------------------------------------------------------------------------

create view public.sake_summaries
with (security_invoker = true) as
select
  s.id,
  s.name,
  s.brewery,
  s.prefecture,
  s.image_url,
  s.created_by,
  s.created_at,
  count(r.id)::int as review_count,
  round(avg(r.rating)::numeric, 1)::float8 as avg_rating,
  greatest(s.created_at, max(r.created_at)) as last_activity_at
from public.sakes s
left join public.reviews r on r.sake_id = s.id
group by s.id;

-- ---------------------------------------------------------------------------
-- 行レベルセキュリティ
--   読む: メンバー全員 / 書く: 本人として / 直す・消す: 本人か管理者
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.sakes enable row level security;
alter table public.purchase_links enable row level security;
alter table public.reviews enable row level security;

create policy "members read profiles" on public.profiles
  for select to authenticated using ((select public.is_member()));

create policy "members read sakes" on public.sakes
  for select to authenticated using ((select public.is_member()));
create policy "members add sakes" on public.sakes
  for insert to authenticated
  with check ((select public.is_member()) and created_by = (select auth.uid()));
create policy "owner or admin edits sakes" on public.sakes
  for update to authenticated
  using (created_by = (select auth.uid()) or (select public.is_admin()))
  with check (created_by = (select auth.uid()) or (select public.is_admin()));
create policy "owner or admin deletes sakes" on public.sakes
  for delete to authenticated
  using (created_by = (select auth.uid()) or (select public.is_admin()));

create policy "members read links" on public.purchase_links
  for select to authenticated using ((select public.is_member()));
create policy "members add links" on public.purchase_links
  for insert to authenticated
  with check ((select public.is_member()) and created_by = (select auth.uid()));
create policy "owner or admin deletes links" on public.purchase_links
  for delete to authenticated
  using (created_by = (select auth.uid()) or (select public.is_admin()));

create policy "members read reviews" on public.reviews
  for select to authenticated using ((select public.is_member()));
create policy "members add reviews" on public.reviews
  for insert to authenticated
  with check ((select public.is_member()) and user_id = (select auth.uid()));
create policy "owner or admin edits reviews" on public.reviews
  for update to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()))
  with check (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "owner or admin deletes reviews" on public.reviews
  for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ---------------------------------------------------------------------------
-- API からの利用許可(未ログインには何も見せない)
-- ---------------------------------------------------------------------------

revoke all on public.profiles, public.sakes, public.purchase_links, public.reviews, public.sake_summaries
  from anon;

grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.sakes to authenticated;
grant select, insert, delete on public.purchase_links to authenticated;
grant select, insert, update, delete on public.reviews to authenticated;
grant select on public.sake_summaries to authenticated;

grant execute on function public.is_member() to authenticated;
grant execute on function public.is_admin() to authenticated;
