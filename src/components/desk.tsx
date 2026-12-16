"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { DEMO_DATE, invoiceHold, products, type Workspace } from "@/domain/operations";
import { supplierName } from "@/domain/supplier-name";
import { resetWorkspace, useDeskStore, writeWorkspace, type WorkspaceMutation } from "./desk-store";
import { DeskGuidePicker, DeskIntro, sampleOrders, type GuideCase } from "./desk-intro";
import { Purchases, Payments } from "./ledger";
import { Shelf, type StockFilter } from "./shelf";
import { ShopCheck } from "./shop-check";

type GuideView = "stock" | "purchases" | "payments";
type View = "today" | GuideView;
type Destination = {
  view: View;
  orderId?: string;
  filter?: StockFilter;
  fromCheck?: boolean;
  guideRun?: number;
  resumeChecks?: boolean;
  overdueOnly?: boolean;
  entrance?: boolean;
};

const steps: readonly { id: GuideView; label: string; step: string }[] = [
  { id: "stock", label: "在庫", step: "残数" },
  { id: "purchases", label: "仕入れ", step: "発注・請求" },
  { id: "payments", label: "支払い", step: "支払予定" },
];
const views: readonly { id: View; label: string }[] = [{ id: "today", label: "確認" }, ...steps];

function Guide({ view, workspace, navigate, dismiss }: {
  view: GuideView; workspace: Workspace; navigate: (view: GuideView) => void; dismiss: () => void;
}) {
  const mugOrder = workspace.orders.find(order => order.lines.some(line => line.productId === "mug"));
  const mugSupplier = supplierName(products.find(product => product.id === "mug")?.supplier ?? "");
  const descriptions: Record<GuideView, string> = {
    stock: "青いマグカップの残数を＋／−で2個にします。補充候補に表示されます。",
    purchases: !mugOrder
      ? `${mugSupplier}の補充候補を確認して、「発注を登録」を押します。`
      : !mugOrder.receivedOn
        ? "登録した発注を開き、荷物が全部届いたら「入荷を記録」を押します。"
        : !mugOrder.invoice
          ? "「請求書を登録」で5,400円、支払期限は12月18日を入れてみましょう。"
          : "請求を登録しました。元の発注額と違うときは、支払予定で差を確認できます。",
    payments: "青いマグカップの明細を開き、差額の理由に「送料」と残すと支払済みを記録できます。",
  };

  return <aside className="guide guide-active" aria-label="初回ガイド">
    <div className="guide-heading"><h2>初回ガイド</h2><button className="text-button" type="button" onClick={dismiss}>閉じる</button></div>
    <ol className="guide-steps">
      {steps.map((item, index) => <li key={item.id}>
        <button type="button" onClick={() => navigate(item.id)} aria-current={view === item.id ? "step" : undefined}>
          <span aria-hidden="true">{index + 1}</span>{item.step}
        </button>
      </li>)}
    </ol>
    <p className="guide-instruction">{descriptions[view]}</p>
    {view === "stock" && <button className="button secondary guide-next" type="button" onClick={() => navigate("purchases")}>補充候補へ</button>}
    {view === "purchases" && mugOrder?.invoice && <button className="button secondary guide-next" type="button" onClick={() => navigate("payments")}>支払予定へ</button>}
    {view === "payments" && <button className="button secondary guide-next" type="button" onClick={dismiss}>ガイドを終了</button>}
  </aside>;
}

export function Desk() {
  const { workspace, warning } = useDeskStore();
  const [destination, setDestination] = useState<Destination>({ view: "today", entrance: true });
  const [guideActive, setGuideActive] = useState(false);
  const [resetCount, setResetCount] = useState(0);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const main = useRef<HTMLElement>(null);
  const checkHeading = useRef<HTMLHeadingElement>(null);
  const guideDialog = useRef<HTMLDialogElement>(null);
  const nextGuideRun = useRef(0);
  const focusMain = useRef(false);
  const help = useRef<HTMLButtonElement>(null);
  const errorMessage = useRef<HTMLParagraphElement>(null);
  const { view, orderId, filter, fromCheck, guideRun, resumeChecks, overdueOnly } = destination;
  const backToCheck = fromCheck ? () => navigate("today", { resumeChecks: true }) : undefined;
  const receiptSample = workspace.orders.find(order => order.id === sampleOrders.receipt);
  const invoiceSample = workspace.orders.find(order => order.id === sampleOrders.invoice);

  function jumpToChecks() {
    checkHeading.current?.focus({ preventScroll: true });
    checkHeading.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }

  function focusPageStart() {
    window.scrollTo({ top: 0, behavior: "instant" });
    main.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (!focusMain.current) return;
    focusMain.current = false;
    if (resumeChecks) {
      jumpToChecks();
      return;
    }
    focusPageStart();
  }, [destination, resumeChecks]);

  function navigate(target: View, options: Omit<Destination, "view"> = {}) {
    if (target === view && filter === options.filter && orderId === options.orderId &&
        fromCheck === options.fromCheck && guideRun === options.guideRun && resumeChecks === options.resumeChecks &&
        overdueOnly === options.overdueOnly) {
      if (target === "today") {
        if (options.resumeChecks) jumpToChecks();
        else focusPageStart();
      }
      return;
    }
    focusMain.current = !options.orderId;
    setNotice(null);
    setDestination({ view: target, ...options });
  }

  function openGuide() {
    guideDialog.current?.showModal();
  }

  function selectGuide(sample: GuideCase) {
    guideDialog.current?.close();
    if (sample !== "stock") {
      nextGuideRun.current += 1;
      navigate(sample === "receipt" ? "purchases" : "payments", { orderId: sampleOrders[sample], fromCheck: true, guideRun: nextGuideRun.current });
      return;
    }
    setGuideActive(true);
    navigate("stock");
    if (view === "stock") requestAnimationFrame(() => main.current?.focus());
  }

  function dismissGuide() {
    setGuideActive(false);
    requestAnimationFrame(() => help.current?.focus({ preventScroll: true }));
  }

  const mutate: WorkspaceMutation = (update, success, feedback) => {
    const error = writeWorkspace(update, feedback?.invalid);
    if (error && feedback) {
      setNotice(null);
      feedback.onError(error);
      return false;
    }
    setNotice(error || success ? { text: error ?? success, error: !!error } : null);
    if (error) requestAnimationFrame(() => errorMessage.current?.focus());
    return !error;
  };

  function reset() {
    if (!window.confirm("記録した棚の数、発注、支払いを消去し、サンプルを最初の状態に戻しますか？")) return;
    const error = resetWorkspace();
    if (error) {
      setNotice({ text: error, error: true });
      return;
    }
    navigate("today");
    setGuideActive(false);
    setResetCount(count => count + 1);
    setNotice({ text: "サンプルを最初の状態に戻しました。", error: false });
  }

  return <>
    <a className="skip" href="#main">本文へ移動</a>
    <div className="desk-shell">
      <header className="desk-header">
        <div className="header-inner">
          <button className="brand" type="button" onClick={() => navigate("today")} aria-label="お店の在庫帳 ホーム">
            <span className="brand-mark" aria-hidden="true">帳</span><span>お店の在庫帳</span>
          </button>
          <nav className="navigation" aria-label="メインメニュー">
            {views.map(item => <button type="button" key={item.id} aria-current={view === item.id ? "page" : undefined}
              onClick={() => item.id === "today" ? navigate("today", { resumeChecks: true }) : navigate(item.id)}>
              <span className={`nav-icon nav-icon--${item.id}`} aria-hidden="true" />{item.label}
            </button>)}
            <button ref={help} className="help-button" type="button" aria-haspopup="dialog" onClick={openGuide}><span aria-hidden="true">?</span>使い方</button>
          </nav>
        </div>
      </header>
      <main id="main" className="desk-main" ref={main} tabIndex={-1}>
        {warning && <p role="alert" className="feedback error">{warning}</p>}
        <div className="desk-grid">
          {guideActive && view !== "today" && !fromCheck && <Guide view={view} workspace={workspace} navigate={navigate} dismiss={dismissGuide} />}
          <div className="work-area" key={resetCount}>
            {view === "today" && <>
              <DeskIntro openGuide={openGuide} jumpToChecks={jumpToChecks} animate={destination.entrance === true} />
              <ShopCheck workspace={workspace} heading={checkHeading}
                reviewOrder={(target, id) => navigate(target, { orderId: id, fromCheck: true })}
                showStock={selected => navigate("stock", { filter: selected })}
                showPurchases={() => navigate("purchases")} showPayments={onlyOverdue => navigate("payments", { overdueOnly: onlyOverdue })} />
            </>}
            {view === "stock" && <Shelf key={filter ?? "all"} workspace={workspace} mutate={mutate}
              openPurchases={() => navigate("purchases")} initialFilter={filter ?? "all"} />}
            {view === "purchases" && <Purchases workspace={workspace} today={DEMO_DATE} mutate={mutate}
              focusedOrderId={orderId} backToCheck={backToCheck} guideRun={guideRun}
              onOpenPayment={id => navigate("payments", { orderId: id, fromCheck, guideRun })} />}
            {view === "payments" && <Payments key={orderId ?? (overdueOnly ? "payments-overdue" : "payments")} workspace={workspace} today={DEMO_DATE} mutate={mutate}
              focusedOrderId={orderId} backToCheck={backToCheck} guideRun={guideRun} overdueOnly={overdueOnly}
              onOpenOrder={id => navigate("purchases", { orderId: id, fromCheck, guideRun })} />}
            <div className="feedback-area">
              {notice && <p className={`feedback ${notice.error ? "error" : ""}`} role={notice.error ? "alert" : "status"}
                ref={notice.error ? errorMessage : undefined} tabIndex={notice.error ? -1 : undefined}>{notice.text}</p>}
            </div>
          </div>
        </div>
      </main>
      <footer className="desk-footer"><span>まちの雑貨店のサンプル</span><button type="button" className="text-button" onClick={reset}>デモデータを初期化</button></footer>
    </div>
    <DeskGuidePicker dialog={guideDialog} select={selectGuide} orderStates={{
      receipt: receiptSample ? (receiptSample.receivedOn ? "reviewed" : "open") : "missing",
      invoice: invoiceSample?.invoice ? (invoiceHold(invoiceSample) && !workspace.paid[`order:${invoiceSample.id}`] ? "open" : "reviewed") : "missing",
    }} />
  </>;
}
