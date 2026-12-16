import Image from "next/image";
import type { RefObject } from "react";
import { ProductPhoto } from "./product-photo";

export type GuideCase = "stock" | "receipt" | "invoice";
export const sampleOrders = { receipt: "bag-restock", invoice: "wrapping-bill" } as const;

const scenarios = [
  { id: "receipt", title: "届いた分だけ記録する", description: ["届いた紙袋の数を", "在庫に反映します。"], photo: "catalog-b3" },
  { id: "invoice", title: "請求額の差を確認", description: ["包装紙の発注額と", "請求額を比べます。"], photo: "catalog-b8" },
  { id: "stock", title: "青いマグで試す", description: ["棚の残数を直し、", "発注や支払いを試します。"], photo: "mug" },
] as const;

export function DeskIntro({ openGuide, jumpToChecks, animate }: {
  openGuide: () => void;
  jumpToChecks: () => void;
  animate: boolean;
}) {
  return <section className="desk-intro" aria-labelledby="intro-title" data-entrance={animate || undefined}>
    <div className="intro-copy">
      <p className="intro-kicker"><span lang="en">Operations Desk</span><span>小さなお店の在庫帳</span></p>
      <h1 id="intro-title">棚から、<br />支払いまで。</h1>
      <p className="intro-description">
        <span>在庫・発注・支払いをひとつに。</span>{" "}
        <span>未着や請求額のずれも確認できます。</span>
      </p>
      <div className="intro-actions">
        <button className="button intro-start" type="button" onClick={openGuide} aria-haspopup="dialog">
          ガイドで試す <span aria-hidden="true">→</span>
        </button>
        <button className="text-button intro-skip" type="button" onClick={jumpToChecks}>
          今日の確認へ <span aria-hidden="true">↓</span>
        </button>
      </div>
    </div>
    <div className="intro-scene">
      <Image src="/shop-counter.webp" alt="" fill unoptimized loading="eager" fetchPriority="high" className="intro-photo" />
      <div className="intro-receipt">
        <p>納品メモ <span>入荷の例</span></p>
        <strong>茶色の紙袋</strong>
        <dl>
          <div><dt>入荷済み</dt><dd>20<span> / 40枚</span></dd></div>
          <div><dt>残り</dt><dd>20<span>枚</span></dd></div>
        </dl>
      </div>
    </div>
  </section>;
}

export function DeskGuidePicker({ dialog, orderStates, select }: {
  dialog: RefObject<HTMLDialogElement | null>;
  orderStates: Record<"receipt" | "invoice", "open" | "reviewed" | "missing">;
  select: (sample: GuideCase) => void;
}) {
  return <dialog ref={dialog} className="desk-guide-picker" aria-labelledby="guide-picker-title" aria-describedby="guide-picker-description">
    <div className="guide-picker-heading">
      <div>
        <h2 id="guide-picker-title">試す場面を選ぶ</h2>
        <p id="guide-picker-description">サンプルで操作を試せます。</p>
      </div>
      <form method="dialog"><button type="submit" className="text-button guide-picker-close">閉じる</button></form>
    </div>
    <ul className="guide-picker-options">
      {scenarios.map(({ id, title, description, photo }) => {
        const state = id === "stock" ? "open" : orderStates[id];
        if (state === "missing") return null;
        return <li key={id}>
          <button type="button" onClick={() => select(id)}>
            <ProductPhoto kind={photo} className="guide-picker-photo" />
            <span><strong>{title}</strong><span>
              {state === "reviewed" ? "確認済みの明細を見る" : description.map(phrase => <span className="guide-phrase" key={phrase}>{phrase}</span>)}
            </span></span>
            <span className="guide-picker-arrow" aria-hidden="true">→</span>
          </button>
        </li>;
      })}
    </ul>
  </dialog>;
}
