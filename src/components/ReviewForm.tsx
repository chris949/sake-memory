"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { saveReview } from "@/app/actions";
import { RatingInput } from "@/components/RatingInput";
import { TasteInput } from "@/components/TasteInput";
import { parseTaste } from "@/lib/taste";
import type { ActionState, Review } from "@/lib/types";

/** レビューの新規投稿と編集に使うフォーム。review を渡すと編集になる。 */
export function ReviewForm({
  sakeId,
  review,
  onDone,
  onCancel,
}: {
  sakeId: string;
  review?: Review;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(saveReview, {});
  const id = useId();
  const errorId = `${id}-error`;
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // 編集を開いたら、すぐ書き直せるよう感想欄にフォーカスを移す
  useEffect(() => {
    if (review) bodyRef.current?.focus();
  }, [review]);

  useEffect(() => {
    if (state.doneAt) onDone?.();
  }, [state.doneAt, onDone]);

  // エラーのときは感想欄に戻す
  useEffect(() => {
    if (state.errorAt) bodyRef.current?.focus();
  }, [state.errorAt]);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="sake_id" value={sakeId} />
      {review && <input type="hidden" name="review_id" value={review.id} />}

      <div>
        <p className="label" aria-hidden>
          評価 <span className="font-normal text-ink-soft">必須</span>
        </p>
        {/* 投稿が成功したら選択を初期化する */}
        <RatingInput
          key={state.doneAt ?? 0}
          defaultValue={review?.rating}
          required
          describedBy={state.error ? errorId : undefined}
        />
      </div>

      <div>
        <label htmlFor={`${id}-body`} className="label">
          感想 <span className="font-normal text-ink-soft">必須</span>
        </label>
        <textarea
          ref={bodyRef}
          id={`${id}-body`}
          name="body"
          required
          maxLength={2000}
          rows={4}
          // エラーで戻ったときは、書いた内容を残す
          defaultValue={state.values?.body ?? review?.body}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? errorId : undefined}
          placeholder="香り、味わい、合わせた料理など"
          className="field resize-y"
        />
      </div>

      <div>
        <p className="label" aria-hidden>
          味わい <span className="font-normal text-ink-soft">任意</span>
        </p>
        {/* 投稿が成功したら印を外す */}
        <TasteInput
          key={state.doneAt ?? 0}
          defaultValue={parseTaste(review?.taste_x, review?.taste_y)}
        />
      </div>

      {state.error && (
        <p key={state.errorAt} id={errorId} role="alert" className="error">
          {state.error}
        </p>
      )}

      <div className="flex items-center gap-2">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {review ? (pending ? "保存中…" : "変更を保存") : pending ? "投稿中…" : "レビューを投稿"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-ghost">
            キャンセル
          </button>
        )}
      </div>

      {!review && (
        <p role="status" className={state.doneAt ? "text-sm font-bold" : "sr-only"}>
          {state.doneAt ? "レビューを投稿しました。" : ""}
        </p>
      )}
    </form>
  );
}
