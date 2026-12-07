"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { createSake, previewLink, searchSakes } from "@/app/actions";
import { RatingInput } from "@/components/RatingInput";
import { SakeImage } from "@/components/SakeImage";
import type { SakeCandidate } from "@/lib/data";
import { PREFECTURES } from "@/lib/prefectures";
import type { ActionState } from "@/lib/types";

type PreviewStatus = "idle" | "found" | "none";

const OPTIONAL = <span className="font-normal text-ink-soft">任意</span>;

export function NewSakeForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(createSake, {});

  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [status, setStatus] = useState<PreviewStatus>("idle");
  const [loadingPreview, startPreview] = useTransition();
  const lastFetched = useRef("");
  const errorRef = useRef<HTMLParagraphElement>(null);

  const [candidates, setCandidates] = useState<SakeCandidate[]>([]);

  /** 貼られたURLのページから、商品名と画像を取ってきて下の欄に入れる。 */
  function loadPreview(value: string) {
    const target = value.trim();
    if (!/^https?:\/\/\S+\.\S+/.test(target) || target === lastFetched.current) return;
    lastFetched.current = target;
    startPreview(async () => {
      const preview = await previewLink(target);
      if (!preview) {
        setStatus("none");
        return;
      }
      setStatus("found");
      setImageUrl(preview.imageUrl ?? "");
      setLinkTitle(preview.siteName ?? "");
      // 手で入れた名前は上書きしない
      setName((current) => current || preview.title || "");
    });
  }

  // 名前を打つたびに、登録済みの似た銘柄を探す(打ち終わりを少し待つ)
  useEffect(() => {
    const keyword = name.trim();
    const timer = setTimeout(async () => {
      setCandidates(keyword.length < 2 ? [] : await searchSakes(keyword));
    }, 350);
    return () => clearTimeout(timer);
  }, [name]);

  // エラーが出たら、その文面までスクロールして読める位置に出す
  useEffect(() => {
    if (state.errorAt) errorRef.current?.focus();
  }, [state.errorAt]);

  // 重複候補へ移るとき、貼ってあるURLを持っていく(そちらの購入リンクに足せるように)
  const carry = /^https?:\/\//.test(url.trim()) ? `?link=${encodeURIComponent(url.trim())}` : "";

  return (
    <form action={formAction} className="flex flex-col gap-10">
      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 font-label text-xl">銘柄</legend>

        <div>
          <label htmlFor="url" className="label">
            購入リンク（URL） {OPTIONAL}
          </label>
          <input
            id="url"
            name="url"
            type="url"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onBlur={(e) => loadPreview(e.target.value)}
            onPaste={(e) => loadPreview(e.clipboardData.getData("text"))}
            placeholder="https://"
            className="field"
            aria-describedby="url-hint"
          />
          <p id="url-hint" className="hint mt-1.5" role="status">
            {loadingPreview
              ? "ページの情報を読み込んでいます…"
              : status === "found"
                ? "ページから名前と画像を取り込みました。名前は短く直せます。"
                : status === "none"
                  ? "ページの情報を取得できませんでした。銘柄名を入力してください。"
                  : "貼り付けると、銘柄名と画像を自動で取り込みます。"}
          </p>
          <input type="hidden" name="image_url" value={imageUrl} />
          <input type="hidden" name="link_title" value={linkTitle} />
        </div>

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
              aria-describedby="name-hint"
              className="field"
            />
            <p id="name-hint" className="hint mt-1.5">
              例：月白 純米吟醸
            </p>
          </div>
        </div>

        <div role="status">
          {candidates.length > 0 && (
            <div className="rounded-md border border-gosu p-4">
              <p className="text-sm font-bold">すでに登録されていませんか？</p>
              <p className="hint">
                似た名前の銘柄が{candidates.length}
                件あります。同じお酒なら、そちらにレビューを書くと感想がまとまります。
              </p>
              <ul className="mt-2 flex flex-col">
                {candidates.map((sake) => (
                  <li key={sake.id}>
                    <Link
                      href={`/sakes/${sake.id}${carry}`}
                      className="flex min-h-11 flex-wrap items-center gap-x-3 text-gosu underline underline-offset-4"
                    >
                      <span className="font-bold">{sake.name}</span>
                      {sake.brewery && (
                        <span className="text-[0.8125rem] text-ink-soft">{sake.brewery}</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="brewery" className="label">
              蔵元 {OPTIONAL}
            </label>
            <input
              id="brewery"
              name="brewery"
              maxLength={100}
              autoComplete="off"
              defaultValue={state.values?.brewery}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="prefecture" className="label">
              都道府県 {OPTIONAL}
            </label>
            <select
              id="prefecture"
              name="prefecture"
              key={state.errorAt}
              defaultValue={state.values?.prefecture ?? ""}
              className="field"
            >
              <option value="">選択しない</option>
              {PREFECTURES.map((prefecture) => (
                <option key={prefecture}>{prefecture}</option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4 border-t border-line pt-8">
        <legend className="float-left mb-1 w-full font-label text-xl">
          レビュー
          <span className="ml-3 font-sans text-[0.8125rem] text-ink-soft">
            任意。あとからでも書けます
          </span>
        </legend>
        <div className="clear-both">
          <p className="label" aria-hidden>
            評価
          </p>
          <RatingInput />
        </div>
        <div>
          <label htmlFor="body" className="label">
            感想
          </label>
          <textarea
            id="body"
            name="body"
            maxLength={2000}
            rows={4}
            defaultValue={state.values?.body}
            placeholder="香り、味わい、合わせた料理など"
            className="field resize-y"
          />
        </div>
      </fieldset>

      <div className="flex flex-col gap-4">
        {state.error && (
          <p key={state.errorAt} ref={errorRef} tabIndex={-1} role="alert" className="error">
            {state.error}
          </p>
        )}
        <div className="flex items-center gap-2">
          <button type="submit" disabled={pending} className="btn btn-primary min-w-36">
            {pending ? "登録中…" : "銘柄を登録"}
          </button>
          <Link href="/" className="btn btn-ghost">
            キャンセル
          </Link>
        </div>
      </div>
    </form>
  );
}
