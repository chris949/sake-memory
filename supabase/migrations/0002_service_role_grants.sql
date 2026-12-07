-- サーバー側(secret key = service_role)からの利用許可。
-- ログイン直後にプロフィールを登録・更新する処理が、この権限で動く。
-- 0001 では authenticated にしか許可しておらず、
-- 「permission denied for table profiles」でログインが失敗していた。

grant select, insert, update, delete
  on public.profiles, public.sakes, public.purchase_links, public.reviews
  to service_role;
grant select on public.sake_summaries to service_role;
