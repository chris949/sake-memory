"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { deleteReview } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Rating } from "@/components/Rating";
import { ReviewForm } from "@/components/ReviewForm";
import { TasteMark } from "@/components/TasteChart";
import { formatDate } from "@/lib/format";
import { describeTaste, parseTaste } from "@/lib/taste";
import type { Review } from "@/lib/types";

export function ReviewCard({ review, canEdit }: { review: Review; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const close = useCallback(() => setEditing(false), []);
  const edited = review.updated_at !== review.created_at;
  const taste = parseTaste(review.taste_x, review.taste_y);

  // 編集を閉じたら、フォーカスを「編集」ボタンへ戻す
  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  return (
    <li className="border-b border-line py-5">
      <div className="flex items-center gap-3">
        <Avatar name={review.author.display_name} url={review.author.avatar_url} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold leading-snug">{review.author.display_name}</p>
          <p className="text-xs text-ink-soft">
            <time dateTime={review.created_at}>{formatDate(review.created_at)}</time>
            {edited && "（編集済み）"}
          </p>
        </div>
        {!editing && (
          <p className="flex shrink-0 items-center gap-2">
            <Rating value={review.rating} size={17} />
            <span className="text-sm font-bold tabular-nums" aria-hidden>
              {review.rating}
            </span>
          </p>
        )}
      </div>

      {editing ? (
        <div className="mt-4">
          <ReviewForm sakeId={review.sake_id} review={review} onDone={close} onCancel={close} />
        </div>
      ) : (
        <>
          <p className="mt-3 max-w-[40em] whitespace-pre-wrap">{review.body}</p>
          {taste && (
            <p className="mt-2 flex items-center gap-2 text-[0.8125rem] text-ink-soft">
              <TasteMark taste={taste} />
              <span>
                <span className="sr-only">味わい: </span>
                {describeTaste(taste)}
              </span>
            </p>
          )}
          {canEdit && (
            <div className="-mb-2 -ml-2 mt-1 flex gap-3">
              <button
                ref={editButton}
                type="button"
                onClick={() => setEditing(true)}
                className="text-action"
              >
                編集
              </button>
              <form action={deleteReview}>
                <input type="hidden" name="review_id" value={review.id} />
                <input type="hidden" name="sake_id" value={review.sake_id} />
                <ConfirmButton
                  message="このレビューを削除しますか？ 元に戻せません。"
                  className="text-action"
                >
                  削除
                </ConfirmButton>
              </form>
            </div>
          )}
        </>
      )}
    </li>
  );
}
