"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { addLink } from "@/app/actions";
import type { ActionState } from "@/lib/types";

/**
 * 購入リンクを足す、折りたたみ式の小さなフォーム。
 * defaultUrl があれば(登録画面から重複候補へ移ってきたとき)、開いた状態でURLを入れておく。
 */
export function AddLinkForm({ sakeId, defaultUrl }: { sakeId: string; defaultUrl?: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(addLink, {});
  const details = useRef<HTMLDetailsElement>(null);
  const id = useId();
  const errorId = `${id}-error`;

  // 追加できたら閉じて、フォーカスを見出しへ戻す
  useEffect(() => {
    if (state.doneAt && details.current) {
      details.current.open = false;
      details.current.querySelector("summary")?.focus();
    }
  }, [state.doneAt]);

  return (
    <div>
      <details ref={details} open={Boolean(defaultUrl)}>
        <summary className="text-action -ml-2 cursor-pointer list-none text-sm font-bold text-gosu [&::-webkit-details-marker]:hidden">
          購入リンクを追加
        </summary>
        <form action={formAction} className="mt-2 flex flex-col gap-3">
          <input type="hidden" name="sake_id" value={sakeId} />
          <div>
            <label htmlFor={`${id}-url`} className="label">
              購入リンク（URL）
            </label>
            <input
              id={`${id}-url`}
              name="url"
              type="url"
              inputMode="url"
              required
              defaultValue={state.values?.url ?? defaultUrl}
              aria-invalid={state.error ? true : undefined}
              aria-describedby={state.error ? errorId : undefined}
              placeholder="https://"
              className="field"
            />
          </div>
          <div>
            <label htmlFor={`${id}-title`} className="label">
              店名 <span className="font-normal text-ink-soft">任意</span>
            </label>
            <input
              id={`${id}-title`}
              name="title"
              maxLength={100}
              defaultValue={state.values?.title}
              aria-describedby={`${id}-title-hint`}
              className="field"
            />
            <p id={`${id}-title-hint`} className="hint mt-1">
              空欄なら、ページから自動で入ります。
            </p>
          </div>
          {state.error && (
            <p key={state.errorAt} id={errorId} role="alert" className="error">
              {state.error}
            </p>
          )}
          <button type="submit" disabled={pending} className="btn btn-ghost self-start">
            {pending ? "追加中…" : "リンクを追加"}
          </button>
        </form>
      </details>
      <p role="status" className="sr-only">
        {state.doneAt ? "購入リンクを追加しました。" : ""}
      </p>
    </div>
  );
}
