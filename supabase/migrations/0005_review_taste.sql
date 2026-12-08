-- レビューに「味わいの位置」を持たせる(任意)。
--
--   taste_x: 0 = 辛口 … 100 = 甘口
--   taste_y: 0 = スッキリ … 100 = 華やか
--
-- 置くなら縦横の両方、置かないなら両方とも空にする。

alter table public.reviews
  add column taste_x smallint check (taste_x between 0 and 100),
  add column taste_y smallint check (taste_y between 0 and 100),
  add constraint reviews_taste_both check ((taste_x is null) = (taste_y is null));
