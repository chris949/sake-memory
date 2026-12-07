"use client";

import { useActionState, useId } from "react";
import { updateProfile } from "@/app/actions";
import type { ActionState, Profile } from "@/lib/types";

/** アプリの中での表示名と、アイコンを出すかどうかを決めるフォーム。 */
export function ProfileForm({
  profile,
}: {
  profile: Pick<Profile, "custom_name" | "show_avatar">;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(updateProfile, {});
  const id = useId();
  const errorId = `${id}-error`;
  const showAvatar = state.values ? state.values.show_avatar === "on" : profile.show_avatar;

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div>
        <label htmlFor={`${id}-name`} className="label">
          表示名 <span className="font-normal text-ink-soft">任意</span>
        </label>
        <input
          id={`${id}-name`}
          name="custom_name"
          maxLength={30}
          autoComplete="nickname"
          defaultValue={state.values?.custom_name ?? profile.custom_name ?? ""}
          aria-invalid={state.error ? true : undefined}
          aria-describedby={`${id}-name-hint${state.error ? ` ${errorId}` : ""}`}
          className="field"
        />
        <p id={`${id}-name-hint`} className="hint mt-1">
          30文字まで。空欄にすると、Discordでの名前を使います。
        </p>
      </div>

      <div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            name="show_avatar"
            defaultChecked={showAvatar}
            aria-describedby={`${id}-avatar-hint`}
            className="size-5 shrink-0 accent-gosu"
          />
          <span className="font-bold">Discordのアイコンを表示する</span>
        </label>
        <p id={`${id}-avatar-hint`} className="hint">
          外すと、アイコンの代わりに表示名の頭文字を表示します。
        </p>
      </div>

      {state.error && (
        <p key={state.errorAt} id={errorId} role="alert" className="error">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? "保存中…" : "保存する"}
        </button>
        <p key={state.doneAt} role="status" className="text-sm text-ink-soft">
          {state.doneAt ? "保存しました。" : ""}
        </p>
      </div>
    </form>
  );
}
