-- 銘柄の写真を、メンバーがアップロードできるようにする。
--
--   見る: だれでも(公開の入れ物。URLを知っていれば見られる)
--   上げる: サーバーのメンバーだけ。自分のID名のフォルダの中にだけ置ける
--   消す・上書き: アプリからはできない(必要なら Supabase の管理画面から)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sake-images',
  'sake-images',
  true,
  1500000,
  array['image/jpeg', 'image/png', 'image/webp']
);

create policy "members upload sake images" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'sake-images'
    and (select public.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
