"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { suggestBrewery, updateSake } from "@/app/actions";
import { BreweryFields, type BrewerySource } from "@/components/BreweryFields";
import { SakeImage } from "@/components/SakeImage";
import type { ActionState, Sake } from "@/lib/types";

type Props = { sake: Pick<Sake, "id" | "name" | "brewery" | "prefecture" | "image_url"> };

export function EditSakeForm({ sake }: Props) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(updateSake, {});

  const [name, setName] = useState(sake.name);
  const [imageUrl, setImageUrl] = useState(sake.image_url ?? "");
  const [brewery, setBrewery] = useState(sake.brewery ?? "");
  const [prefecture, setPrefecture] = useState(sake.prefecture ?? "");
  const [source, setSource] = useState<BrewerySource>(null);
  const [notFound, setNotFound] = useState(false);
  const [looking, startLookup] = useTransition();
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (state.errorAt) errorRef.current?.focus();
  }, [state.errorAt]);

  /** 銘柄名から蔵元と都道府県を調べて、欄に入れる(保存するまでは変わらない)。 */
  function lookUp() {
    startLookup(async () => {
      const guess = await suggestBrewery(name);
      setNotFound(!guess);
      if (!guess) return;
      setBrewery(guess.brewery ?? "");
      setPrefecture(guess.prefecture ?? "");
      setSource(guess.source);
    });
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="sake_id" value={sake.id} />

      <div className="flex gap-4">
        <SakeImage
          name={name || "銘柄"}
          url={/^https?:\/\/\S+\.\S+/.test(imageUrl.trim()) ? imageUrl.trim() : null}
          alt=""
          className="h-28 w-20 shrink-0 rounded-sm border border-line"
        />
        <div className="min-w-0 flex-1">
          <label htmlFor="name" className="label">
            銘柄名 <span className="font-normal text-ink-soft">必須</span>
          </label>
          <input
            id="name"
            name="name"
            required
            maxLength={100}
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="field"
          />
        </div>
      </div>

      <div>
        <BreweryFields
          brewery={brewery}
          prefecture={prefecture}
          source={source}
          onBrewery={(value) => {
            setBrewery(value);
            setSource(null);
          }}
          onPrefecture={(value) => {
            setPrefecture(value);
            setSource(null);
          }}
        />
        <div className="mt-2 flex flex-wrap items-center gap-x-3">
          <button
            type="button"
            onClick={lookUp}
            disabled={looking || name.trim().length < 2}
            className="btn btn-ghost"
          >
            {looking ? "調べています…" : "銘柄名から蔵元を調べる"}
          </button>
          <p className="hint" role="status">
            {notFound && !looking && "見つかりませんでした。手で入力してください。"}
          </p>
        </div>
      </div>

      <div>
        <label htmlFor="image_url" className="label">
          画像のURL <span className="font-normal text-ink-soft">任意</span>
        </label>
        <input
          id="image_url"
          name="image_url"
          type="url"
          inputMode="url"
          maxLength={2000}
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          placeholder="https://"
          aria-describedby="image-hint"
          className="field"
        />
        <p id="image-hint" className="hint mt-1.5">
          空にすると、画像なしの表示になります。
        </p>
      </div>

      <div className="flex flex-col gap-4">
        {state.error && (
          <p key={state.errorAt} ref={errorRef} tabIndex={-1} role="alert" className="error">
            {state.error}
          </p>
        )}
        <div className="flex items-center gap-2">
          <button type="submit" disabled={pending} className="btn btn-primary min-w-36">
            {pending ? "保存中…" : "保存する"}
          </button>
          <Link href={`/sakes/${sake.id}`} className="btn btn-ghost">
            キャンセル
          </Link>
        </div>
      </div>
    </form>
  );
}
