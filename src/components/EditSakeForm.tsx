"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { findLinkImages, suggestBrewery, updateSake } from "@/app/actions";
import { BreweryFields, type BrewerySource } from "@/components/BreweryFields";
import { ImagePicker } from "@/components/ImagePicker";
import { SakeImage } from "@/components/SakeImage";
import type { ActionState, Sake } from "@/lib/types";

type Props = { sake: Pick<Sake, "id" | "name" | "brewery" | "prefecture" | "image_url"> };

/** 銘柄の編集フォーム。キャンセルして開き直したときは、保存されている内容から始める。 */
export function EditSakeForm({ sake }: Props) {
  const { bfcacheId } = useRouter();
  return <EditSakeFormBody key={bfcacheId} sake={sake} />;
}

function EditSakeFormBody({ sake }: Props) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(updateSake, {});

  const [name, setName] = useState(sake.name);
  const [imageUrl, setImageUrl] = useState(sake.image_url ?? "");
  const [brewery, setBrewery] = useState(sake.brewery ?? "");
  const [prefecture, setPrefecture] = useState(sake.prefecture ?? "");
  const [source, setSource] = useState<BrewerySource>(null);
  const [notFound, setNotFound] = useState(false);
  const [looking, startLookup] = useTransition();
  // いまの画像も候補に入れておき、選び直したあとで戻せるようにする
  const [imageChoices, setImageChoices] = useState(sake.image_url ? [sake.image_url] : []);
  const [noImages, setNoImages] = useState(false);
  const [searching, startSearch] = useTransition();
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

  /** この銘柄の購入リンクのページから、画像の候補を集める。 */
  function searchImages() {
    startSearch(async () => {
      const found = await findLinkImages(sake.id);
      setNoImages(found.length === 0);
      setImageChoices((current) => [...new Set([...current, ...found])]);
    });
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="sake_id" value={sake.id} />

      <div className="flex gap-4">
        <SakeImage
          name={name || "銘柄"}
          url={imageUrl || null}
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
        <ImagePicker value={imageUrl} candidates={imageChoices} onChange={setImageUrl}>
          <button
            type="button"
            onClick={searchImages}
            disabled={searching}
            className="btn btn-ghost"
          >
            {searching ? "探しています…" : "購入リンクから画像を探す"}
          </button>
        </ImagePicker>
        <p className="hint" role="status">
          {noImages && !searching && "購入リンクのページから画像を見つけられませんでした。"}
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
