"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import {
  MAX_YEN,
  addExpense,
  correctReceipt,
  getOrderReceipts,
  getPayables,
  getSuggestions,
  invoiceHold,
  markPaid,
  orderTotal,
  outstandingCount,
  placeOrder,
  products,
  receiveOrder,
  receivedCount,
  recordInvoice,
  recordReceipt,
  reviewInvoiceDifference,
  undoPayment,
  type Order,
  type Payable,
  type Photo,
  type Receipt,
  type Suggestion,
  type Workspace,
} from "@/domain/operations";
import "./ledger.css";
import { supplierName } from "@/domain/supplier-name";
import type { WorkspaceMutation as Mutate } from "./desk-store";
import { ProductPhoto } from "./product-photo";

interface LedgerProps {
  workspace: Workspace;
  today: string;
  mutate: Mutate;
  focusedOrderId?: string;
  onOpenOrder?: (orderId: string) => void;
  backToCheck?: () => void;
  guideRun?: number;
  overdueOnly?: boolean;
}

const currency = new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" });
const formatYen = (amount: number) => currency.format(amount);

function displayDate(iso: string) {
  return `${Number(iso.slice(5, 7))}月${Number(iso.slice(8, 10))}日`;
}

function displayMonth(month: string) {
  return `${month.slice(0, 4)}年${Number(month.slice(5))}月`;
}

const monthPattern = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/;

function shiftMonth(month: string, offset: -1 | 1) {
  const [year, number] = month.split("-").map(Number);
  const index = year * 12 + number - 1 + offset;
  return `${Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, "0")}`;
}

function productFor(id: string) {
  return products.find((product) => product.id === id);
}

function Thumbnail({ photo }: { photo: Photo }) {
  return <ProductPhoto kind={photo} className="ledger-thumbnail" />;
}

function FocusedRecord({ heading, back, guideNote, guideRun, children }: {
  heading: string; back: () => void; guideNote?: string; guideRun?: number; children: ReactNode;
}) {
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const target = content.current?.querySelector(guideRun ? "[data-guide-target]" : ".difference-form");
      target?.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [guideRun]);

  return <div className="ledger-view focused-record">
    <header className="focused-record-heading">
      <h1>{heading}</h1>
      <button type="button" className="text-button" onClick={back}><span aria-hidden="true">←</span>今日の確認へ戻る</button>
    </header>
    {guideNote && <aside className="focused-guide" aria-label="操作ガイド">
      <strong>ガイド</strong><p>{guideNote}</p>
    </aside>}
    <div className="focused-record-content" ref={content}>{children}</div>
  </div>;
}

function OrderQuantities({ order }: { order: Order }) {
  return (
    <ul className="order-lines">
      {order.lines.map((line) => {
        const product = productFor(line.productId);
        const received = receivedCount(order, line.productId);
        const outstanding = line.quantity - received;
        return (
          <li key={line.productId}>
            <div className="order-line-product">
              <strong>{product?.name ?? line.productId}</strong>
              <span className="ledger-note">単価 {formatYen(line.unitPrice)}</span>
            </div>
            <dl className="order-quantities">
              <div><dt>発注</dt><dd>{line.quantity}{product?.unit}</dd></div>
              <div><dt>入荷済み</dt><dd>{received}{product?.unit}</dd></div>
              <div data-outstanding={outstanding > 0 || undefined}><dt>残り</dt><dd>{outstanding}{product?.unit}</dd></div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

function PartialReceipt({ order, today, mutate, onRecorded, guideRun }: {
  order: Order;
  today: string;
  mutate: Mutate;
  onRecorded: () => void;
  guideRun?: number;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const [empty, setEmpty] = useState(false);
  useEffect(() => {
    if (guideRun && details.current) details.current.open = true;
  }, [guideRun]);
  const available = order.lines.flatMap((line) => {
    const remaining = line.quantity - receivedCount(order, line.productId);
    const product = productFor(line.productId);
    return product && remaining > 0 ? [{ product, remaining }] : [];
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const quantities = Object.fromEntries(available.flatMap(({ product }) => {
      const quantity = Number(data.get(product.id));
      return quantity > 0 ? [[product.id, quantity] as const] : [];
    }));
    if (Object.keys(quantities).length === 0) {
      setEmpty(true);
      form.querySelector<HTMLInputElement>("input")?.focus();
      return;
    }
    const receipt = { id: crypto.randomUUID(), receivedOn: today, quantities };
    if (mutate(current => recordReceipt(current, order.id, receipt), "届いた分を棚の在庫に反映しました。")) {
      form.reset();
      setEmpty(false);
      if (details.current && !guideRun) details.current.open = false;
      onRecorded();
    }
  }

  return (
    <details className="ledger-disclosure receipt-entry" ref={details}>
      <summary>一部の入荷を記録</summary>
      <form className="receipt-form" onSubmit={submit} onChange={() => setEmpty(false)}>
        {!guideRun && <p className="ledger-note">今回届いた数を入力します。残りは次の入荷まで残ります。</p>}
        {available.map(({ product, remaining }, index) => (
          <label key={product.id}>
            <span>{product.name} <small>残り {remaining}{product.unit}</small></span>
            <input type="number" name={product.id} aria-label={`${product.name}の届いた数`} min={0} max={remaining} step={1} inputMode="numeric"
              data-guide-target={index === 0 || undefined} />
          </label>
        ))}
        {empty && <p className="ledger-error" role="alert">今回届いた数を1つ以上入力してください。</p>}
        <button type="submit" className="button">届いた分を記録</button>
      </form>
    </details>
  );
}

function InvoiceEditor({ order, paid, today, mutate }: {
  order: Order;
  paid: boolean;
  today: string;
  mutate: Mutate;
}) {
  const formDetails = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const estimate = orderTotal(order);
  const invoice = order.invoice;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amount = Number(data.get("amount"));
    const dueOn = String(data.get("dueOn"));
    if (mutate((current) => recordInvoice(current, order.id, amount, dueOn), "請求を登録しました。")) {
      if (formDetails.current) formDetails.current.open = false;
      summary.current?.focus();
    }
  }

  return (
    <div className="invoice-entry">
      {invoice && (
        <dl className="invoice-facts">
          <div><dt>請求額</dt><dd>{formatYen(invoice.amount)}</dd></div>
          <div><dt>発注額との差</dt><dd>{formatYen(invoice.amount - estimate)}</dd></div>
          <div><dt>支払期限</dt><dd><time dateTime={invoice.dueOn}>{displayDate(invoice.dueOn)}</time></dd></div>
        </dl>
      )}
      {paid ? (
        <p className="ledger-note">支払済み</p>
      ) : (
        <details className="ledger-disclosure" ref={formDetails}>
          <summary ref={summary}>{invoice ? "請求を修正" : "請求書を登録"}</summary>
          <form className="ledger-form" onSubmit={submit} key={invoice ? `${invoice.amount}-${invoice.dueOn}` : "new"}>
            <label>請求額（円）
              <input type="number" name="amount" min={1} max={MAX_YEN} step={1} defaultValue={invoice?.amount ?? estimate} required />
            </label>
            <label>支払期限
              <input type="date" name="dueOn" defaultValue={invoice?.dueOn ?? today} required />
            </label>
            <button className="button" type="submit">請求を登録</button>
          </form>
        </details>
      )}
    </div>
  );
}

function ReceiptCorrection({ order, receipt, mutate, onRecorded }: {
  order: Order; receipt: Receipt; mutate: Mutate; onRecorded: () => void;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const warning = useRef<HTMLParagraphElement>(null);
  const [error, setError] = useState("");
  const items = order.lines.flatMap(line => {
    if (!Object.hasOwn(receipt.quantities, line.productId)) return [];
    const product = productFor(line.productId);
    const count = receipt.quantities[line.productId];
    const max = line.quantity - receivedCount(order, line.productId) + count;
    return product ? [{ product, count, max }] : [];
  });

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const quantities = Object.fromEntries(items.map(({ product }) => [product.id, Number(data.get(product.id))]));
    const cancelled = Object.values(quantities).every(quantity => quantity === 0);
    if (cancelled && !window.confirm("この入荷記録を取り消し、在庫数と入荷待ちの数を更新しますか？")) return;

    if (mutate(
      current => correctReceipt(current, order.id, receipt.id, quantities, receipt.quantities),
      cancelled ? "入荷記録を取り消し、在庫数を更新しました。" : "入荷数を訂正し、在庫に反映しました。",
      {
        invalid: "入荷数を訂正できません。最新の入荷記録と、訂正後の在庫が0〜9,999に収まるかを確認してください。",
        onError: message => {
          setError(message);
          requestAnimationFrame(() => warning.current?.focus());
        },
      },
    )) {
      setError("");
      if (details.current) details.current.open = false;
      onRecorded();
    }
  }

  return <details className="ledger-disclosure receipt-correction" ref={details}>
    <summary>この入荷を訂正</summary>
    <form className="receipt-form" onSubmit={save} onChange={() => setError("")} key={JSON.stringify(receipt.quantities)}>
      <p className="ledger-note">入荷数の差分を在庫に反映します。すべて0にすると、この入荷記録を取り消します。</p>
      {error && <p className="ledger-error" role="alert" ref={warning} tabIndex={-1}>{error}</p>}
      {items.map(({ product, count, max }) => <label key={product.id}>
        <span>{product.name} <small>入荷数（{product.unit}）</small></span>
        <input type="number" name={product.id} aria-label={`${product.name}の入荷数`}
          defaultValue={count} min={0} max={max} step={1} inputMode="numeric" required />
      </label>)}
      <button className="button" type="submit">入荷数の訂正を保存</button>
    </form>
  </details>;
}

function ReceiptLog({ order, paid, mutate, onRecorded }: {
  order: Order; paid: boolean; mutate: Mutate; onRecorded: () => void;
}) {
  const receipts = getOrderReceipts(order);
  if (!receipts.length) return null;
  return <details className="ledger-disclosure receipt-log">
    <summary>入荷の記録（{receipts.length}回）</summary>
    {paid && <p className="ledger-note">入荷数を訂正するには、先に支払明細で支払記録を取り消してください。</p>}
    <ul>
      {receipts.map(receipt => <li key={receipt.id}>
        <time dateTime={receipt.receivedOn}>{displayDate(receipt.receivedOn)}</time>
        <div>
          <p>{Object.entries(receipt.quantities).filter(([, quantity]) => quantity > 0).map(([id, quantity]) => {
            const product = productFor(id);
            return `${product?.name ?? id} ${quantity}${product?.unit ?? ""}`;
          }).join("、")}</p>
          {!paid && <ReceiptCorrection order={order} receipt={receipt} mutate={mutate} onRecorded={onRecorded} />}
        </div>
      </li>)}
    </ul>
  </details>;
}

function OrderRecord({ order, paid, today, mutate, focused, onOpenPayment, isolated = false, guideRun }: {
  order: Order;
  paid: boolean;
  today: string;
  mutate: Mutate;
  focused: boolean;
  onOpenPayment: (orderId: string) => void;
  isolated?: boolean;
  guideRun?: number;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const RecordHeading = isolated ? "h2" : "h3";
  const remaining = outstandingCount(order);
  const partiallyReceived = !order.receivedOn && order.lines.some(line => receivedCount(order, line.productId) > 0);
  const remainingLines = order.lines.filter(line => line.quantity > receivedCount(order, line.productId));
  const firstRemaining = remainingLines[0];
  const remainingUnit = remainingLines.length === 1 && firstRemaining ? productFor(firstRemaining.productId)?.unit : undefined;
  const remainingLabel = remainingUnit ? `残り${remaining}${remainingUnit}` : `残り${remainingLines.length}品目`;

  useEffect(() => {
    if (focused) title.current?.focus();
  }, [focused, guideRun]);

  function focusTitle() {
    requestAnimationFrame(() => title.current?.focus());
  }

  function receive() {
    if (mutate((current) => receiveOrder(current, order.id, today), "入荷を記録し、棚の在庫に反映しました。")) {
      focusTitle();
    }
  }

  return (
    <article className="order-record" aria-label={`${supplierName(order.supplier)}の発注`}>
      <header className="order-heading">
        <div>
          <RecordHeading ref={title} tabIndex={-1}>{supplierName(order.supplier)}</RecordHeading>
          <p className="ledger-note"><time dateTime={order.createdOn}>{displayDate(order.createdOn)}</time>に発注を登録</p>
        </div>
        <div className="order-amount"><span className="ledger-note">発注額</span><strong className="ledger-price">{formatYen(orderTotal(order))}</strong></div>
      </header>
      <OrderQuantities order={order} />
      <div className="order-actions">
        {order.receivedOn ? (
          <>
            <p className="ledger-note">入荷済み <time dateTime={order.receivedOn}>{displayDate(order.receivedOn)}</time></p>
            {order.invoice && <button className="text-button" type="button"
              onClick={() => onOpenPayment(order.id)}>この支払明細を見る</button>}
          </>
        ) : (
          <>
            <span className="ledger-hold">{partiallyReceived ? "一部入荷済み" : "入荷待ち"} · {remainingLabel}</span>
            <button className="button secondary" type="button" onClick={receive}>{partiallyReceived ? "残りをすべて入荷" : "入荷を記録"}</button>
          </>
        )}
      </div>
      {!order.receivedOn && <PartialReceipt order={order} today={today} mutate={mutate} onRecorded={focusTitle} guideRun={guideRun} />}
      <ReceiptLog order={order} paid={paid} mutate={mutate} onRecorded={focusTitle} />
      <InvoiceEditor order={order} paid={paid} today={today} mutate={mutate} />
    </article>
  );
}

export function Purchases({ workspace, today, mutate, focusedOrderId, onOpenPayment, backToCheck, guideRun }: LedgerProps & {
  onOpenPayment: (orderId: string) => void;
}) {
  const historyTitle = useRef<HTMLHeadingElement>(null);
  const isPaid = (order: Order) => Boolean(workspace.paid[`order:${order.id}`]);
  const active = workspace.orders.filter(order => !isPaid(order) || !order.receivedOn || order.id === focusedOrderId);
  const archived = workspace.orders.filter(order => isPaid(order) && order.receivedOn && order.id !== focusedOrderId);
  const groups = new Map<string, Suggestion[]>();
  for (const suggestion of getSuggestions(workspace)) {
    const supplier = suggestion.product.supplier;
    const entries = groups.get(supplier) ?? [];
    entries.push(suggestion);
    groups.set(supplier, entries);
  }

  function register(event: MouseEvent<HTMLButtonElement>) {
    const supplier = event.currentTarget.value;
    const id = crypto.randomUUID();
    if (mutate(current => placeOrder(current, supplier, id, today), "発注を登録しました。")) {
      requestAnimationFrame(() => historyTitle.current?.focus());
    }
  }

  function showOrder(order: Order, isolated = false) {
    return <OrderRecord key={order.id} order={order} today={today} mutate={mutate}
      paid={isPaid(order)} focused={order.id === focusedOrderId} onOpenPayment={onOpenPayment} isolated={isolated} guideRun={guideRun} />;
  }

  const targetOrder = backToCheck && workspace.orders.find(order => order.id === focusedOrderId);
  if (targetOrder && backToCheck) return <FocusedRecord heading="入荷の確認" back={backToCheck} guideRun={guideRun}
    guideNote={guideRun ? (targetOrder.receivedOn
      ? (isPaid(targetOrder) ? "全数の入荷と支払いを記録済みです。"
        : "入荷がそろいました。「この支払明細を見る」で請求を確認できます。")
      : "届いた数を入力して記録します。") : undefined}>
    {showOrder(targetOrder, true)}
  </FocusedRecord>;

  return (
    <div className="ledger-view">
      <h1 className="view-title">仕入れ</h1>
      <section className="ledger-section" aria-labelledby="purchase-ideas">
        <div className="ledger-section-head">
          <h2 id="purchase-ideas">補充候補</h2>
          <span className="ledger-note">在庫と入荷予定を反映</span>
        </div>
        {groups.size ? <div className="supplier-sheets">{[...groups].map(([supplier, entries]) => (
          <section className="supplier-sheet" key={supplier} aria-label={`${supplierName(supplier)}の補充候補`}>
            <div className="order-heading">
              <h3>{supplierName(supplier)}</h3>
              <strong className="ledger-price">{formatYen(entries.reduce((sum, entry) => sum + entry.amount, 0))}</strong>
            </div>
            <ul className="suggestion-lines">
              {entries.map(({ product, stock, incoming, shortage, quantity }) => (
                <li key={product.id}>
                  <Thumbnail photo={product.photo} />
                  <div>
                    <strong>{product.name}</strong>
                    <p className="ledger-note">在庫 {stock}{product.unit} ／ 入荷予定 {incoming}{product.unit}</p>
                    <p className="ledger-note">{shortage}{product.unit}不足・{product.lot}{product.unit}単位</p>
                  </div>
                  <strong className="suggestion-quantity">{quantity}{product.unit}</strong>
                </li>
              ))}
            </ul>
            <div className="supplier-action">
              <button
                type="button"
                className="button"
                aria-label={`${supplierName(supplier)}の発注を登録`}
                value={supplier}
                onClick={register}
              >
                発注を登録
              </button>
            </div>
          </section>
        ))}</div> : <p className="ledger-empty">今の在庫と入荷予定で、棚の目安数を満たしています。</p>}
      </section>

      <section className="ledger-section order-history" aria-labelledby="order-history">
        <div className="ledger-section-head"><h2 id="order-history" ref={historyTitle} tabIndex={-1}>登録した発注</h2></div>
        {active.map(order => showOrder(order))}
        {archived.length > 0 && (
          <details className="ledger-disclosure order-archive">
            <summary>入荷・支払済みの発注（{archived.length}件）</summary>
            {archived.map(order => showOrder(order))}
          </details>
        )}
        {workspace.orders.length === 0 && <p className="ledger-empty">発注を登録すると、ここで入荷と請求を記録できます。</p>}
      </section>
    </div>
  );
}

function FixedExpenseForm({ month, mutate }: { month: string; mutate: Mutate }) {
  const details = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [nameError, setNameError] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name")).trim();
    if (!name) {
      setNameError(true);
      nameRef.current?.focus();
      return;
    }
    const expense = {
      id: crypto.randomUUID(),
      name,
      amount: Number(data.get("amount")),
      day: Number(data.get("day")),
      startMonth: month,
    };
    if (mutate((current) => addExpense(current, expense), "毎月の固定費を登録しました。")) {
      form.reset();
      if (details.current) details.current.open = false;
      summary.current?.focus();
    }
  }

  return (
    <details className="ledger-disclosure fixed-expense" ref={details}>
      <summary ref={summary}>固定費を追加</summary>
      <form className="ledger-form fixed-expense-form" onSubmit={submit}>
        <label>費用名 <input ref={nameRef} name="name" type="text" maxLength={60} placeholder="例：家賃" required
          onChange={() => setNameError(false)} aria-invalid={nameError || undefined} aria-describedby={nameError ? "expense-name-error" : undefined} /></label>
        <label>金額（円） <input name="amount" type="number" min={1} max={MAX_YEN} step={1} required /></label>
        <label>毎月の支払日 <input name="day" type="number" min={1} max={31} step={1} required /></label>
        {nameError && <p id="expense-name-error" className="field-error" role="alert">費用名を入力してください。</p>}
        <p className="ledger-note">{month.slice(0, 4)}年{Number(month.slice(5))}月から毎月表示します。指定の日がない月は月末に表示します。</p>
        <button className="button" type="submit">固定費を登録</button>
      </form>
    </details>
  );
}

function DifferenceReview({ order, today, mutate, onReviewed }: {
  order: Order;
  today: string;
  mutate: Mutate;
  onReviewed: () => void;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const [missing, setMissing] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason")).trim();
    if (!reason) {
      setMissing(true);
      input.current?.focus();
      return;
    }
    if (mutate(current => reviewInvoiceDifference(current, order.id, reason, today), "差額の理由を記録しました。")) onReviewed();
  }

  return (
    <form className="difference-form" onSubmit={submit} data-guide-target>
      <label>差額の理由
        <textarea ref={input} name="reason" rows={2} maxLength={200} placeholder="例：送料が加算された" required
          aria-invalid={missing || undefined} onChange={() => setMissing(false)} />
      </label>
      {missing && <p className="ledger-error" role="alert">差額の理由を入力してください。</p>}
      <button className="button" type="submit">差額を確認済みにする</button>
    </form>
  );
}

function PayableRow({ entry, today, mutate, focused, onOpenOrder, isolated = false, guideRun, onPaid }: {
  entry: Payable;
  today: string;
  mutate: Mutate;
  focused: boolean;
  onOpenOrder?: (orderId: string) => void;
  isolated?: boolean;
  guideRun?: number;
  onPaid?: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const details = useRef<HTMLDetailsElement>(null);
  const RecordHeading = isolated ? "h2" : "h3";
  const overdue = !entry.paidOn && entry.dueOn < today;
  const [justPaid, setJustPaid] = useState(false);
  const quickUndo = isolated || justPaid;
  const order = entry.order;
  const hold = order && !entry.paidOn ? invoiceHold(order) : null;
  const line = order?.lines[0];
  const product = line && productFor(line.productId);
  const otherItems = order ? order.lines.length - 1 : 0;

  useEffect(() => {
    if (!focused) return;
    if (details.current) details.current.open = true;
    title.current?.focus({ preventScroll: true });
    if (!isolated) title.current?.scrollIntoView({ block: "center" });
  }, [focused, isolated, guideRun]);

  function focusTitle() {
    requestAnimationFrame(() => title.current?.focus());
  }

  function pay() {
    if (mutate((current) => markPaid(current, entry.id, today), "支払済みにしました。")) {
      setJustPaid(true);
      if (onPaid) onPaid();
      else title.current?.focus();
    }
  }

  function undo() {
    if (mutate(current => undoPayment(current, entry.id), "支払いの記録を取り消しました。")) {
      setJustPaid(false);
      title.current?.focus();
    }
  }

  return (
    <li className="payable-row" data-hold={hold || undefined} aria-label={entry.title}>
      <div className={overdue ? "payable-date is-overdue" : "payable-date"}>
        <time dateTime={entry.dueOn}>
          <span>{Number(entry.dueOn.slice(5, 7))}月</span>
          <strong>{Number(entry.dueOn.slice(8, 10))}</strong>
          <span>日</span>
        </time>
        {overdue && <span className="ledger-note">期限超過</span>}
      </div>
      <div className="payable-item">
        {product && <Thumbnail photo={product.photo} />}
        <div>
          <RecordHeading ref={title} tabIndex={-1}>
            {product && otherItems > 0 ? <>{product.name} <span className="payable-title-more">ほか{otherItems}品目</span></> : entry.title}
          </RecordHeading>
          <p className="ledger-note">{order ? supplierName(order.supplier) : "毎月かかる費用"}</p>
        </div>
      </div>
      <strong className="ledger-price">{formatYen(entry.amount)}</strong>
      <div className="payable-action">
        {entry.paidOn ? (
          <>
            <p className="ledger-note">支払済み <time dateTime={entry.paidOn}>{displayDate(entry.paidOn)}</time></p>
            {quickUndo && <button className="text-button" type="button" onClick={undo}>支払記録を取り消す</button>}
          </>
        ) : hold ? (
          <span className="ledger-hold">{hold === "awaiting-receipt" ? "入荷確認待ち" : "差額確認待ち"}</span>
        ) : (
          <button type="button" className="text-button" onClick={pay}>支払済みにする</button>
        )}
      </div>
      {(order || (entry.paidOn && !quickUndo)) && (
        <details className="ledger-disclosure payable-details" ref={details}>
          <summary>{entry.paidOn && !quickUndo ? "支払記録を訂正"
            : hold === "awaiting-receipt" ? "入荷状況を確認"
              : hold === "needs-review" ? "差額を確認" : "元の発注を見る"}</summary>
          {entry.paidOn && !quickUndo && <div className="payment-correction">
            <p className="ledger-note">取り消すと、この明細が未払いに戻ります。</p>
            <button className="text-button" type="button" onClick={undo}>支払記録を取り消す</button>
          </div>}
          {order && <>
            <dl className="invoice-facts">
              <div><dt>発注額</dt><dd>{formatYen(orderTotal(order))}</dd></div>
              <div><dt>請求額</dt><dd>{formatYen(entry.amount)}</dd></div>
              <div><dt>差額</dt><dd>{formatYen(entry.amount - orderTotal(order))}</dd></div>
            </dl>
            {hold === "awaiting-receipt" && (
              <div className="receipt-next">
                <p className="ledger-note">残りの入荷を記録すると、請求を照合できます。</p>
                {onOpenOrder && <button className="text-button" type="button" onClick={() => onOpenOrder(order.id)}>発注の入荷を確認する</button>}
              </div>
            )}
            {hold === "needs-review" && <DifferenceReview order={order} today={today} mutate={mutate} onReviewed={focusTitle} />}
            {order.invoice?.review && <p className="ledger-note review-note">差額を確認済み · {order.invoice.review.reason}</p>}
            <OrderQuantities order={order} />
          </>}
        </details>
      )}
    </li>
  );
}

export function Payments(props: LedgerProps) {
  const invoice = props.workspace.orders.find(order => order.id === props.focusedOrderId)?.invoice;
  const initialMonth = (invoice?.dueOn ?? props.today).slice(0, 7);
  if (props.backToCheck && invoice) {
    const entry = getPayables(props.workspace, initialMonth).find(payable => payable.order?.id === props.focusedOrderId);
    if (entry) return <FocusedRecord heading="支払いの確認" back={props.backToCheck} guideRun={props.guideRun}
      guideNote={props.guideRun ? paymentGuide(entry) : undefined}>
      <ul className="payable-list">
        <PayableRow entry={entry} today={props.today} mutate={props.mutate} focused isolated guideRun={props.guideRun} onOpenOrder={props.onOpenOrder} />
      </ul>
    </FocusedRecord>;
  }
  return <MonthLedger key={props.focusedOrderId} initialMonth={initialMonth} {...props} />;
}

function paymentGuide(entry: Payable) {
  if (entry.paidOn) return "この明細は支払済みです。画面下の明細で確認した内容を見返せます。";
  const hold = entry.order && invoiceHold(entry.order);
  if (hold === "needs-review") return "発注額と請求額を比べ、差額の理由を入力して確認済みにします。";
  if (hold === "awaiting-receipt") return "まだ届いていない品物があります。先に入荷を記録しましょう。";
  return "確認が済みました。支払済みを記録できます。";
}

function MonthLedger({ workspace, today, mutate, focusedOrderId, onOpenOrder, initialMonth, overdueOnly = false }: LedgerProps & { initialMonth: string }) {
  const [month, setMonth] = useState(initialMonth);
  const [jumpToEntry, setJumpToEntry] = useState(focusedOrderId !== undefined);
  const [filterOverdue, setFilterOverdue] = useState(overdueOnly);
  const monthJump = useRef<HTMLDetailsElement>(null);
  const monthSummary = useRef<HTMLElement>(null);
  const listTitle = useRef<HTMLHeadingElement>(null);
  const entries = getPayables(workspace, month);
  const visibleEntries = filterOverdue ? entries.filter(entry => !entry.paidOn && entry.dueOn < today) : entries;
  const remaining = entries.reduce((sum, entry) => sum + (entry.paidOn ? 0 : entry.amount), 0);
  const paid = entries.reduce((sum, entry) => sum + (entry.paidOn ? entry.amount : 0), 0);
  const held = entries.reduce((sum, entry) => sum + (!entry.paidOn && entry.order && invoiceHold(entry.order) ? entry.amount : 0), 0);

  useEffect(() => {
    if (overdueOnly) listTitle.current?.focus();
  }, [overdueOnly]);

  function moveMonth(offset: -1 | 1) {
    if (monthJump.current) monthJump.current.open = false;
    setJumpToEntry(false);
    setFilterOverdue(false);
    setMonth(current => shiftMonth(current, offset));
  }

  function handleMonthEscape(event: KeyboardEvent<HTMLDetailsElement>) {
    if (event.key !== "Escape" || !event.currentTarget.open) return;
    event.preventDefault();
    event.currentTarget.open = false;
    monthSummary.current?.focus();
  }

  function focusList() {
    requestAnimationFrame(() => listTitle.current?.focus());
  }

  return (
    <div className="ledger-view payment-view">
      <h1 className="view-title">支払予定</h1>
      <section className="month-book" aria-label="月ごとの支払予定">
        <div className="month-navigation" role="group" aria-label="月を切り替える">
          <button className="month-arrow" type="button" aria-label="前の月" disabled={month === "1000-01"}
            onClick={() => moveMonth(-1)}><span aria-hidden="true">‹</span></button>
          <details className="month-jump" ref={monthJump} onKeyDown={handleMonthEscape}>
            <summary ref={monthSummary} aria-label={`${displayMonth(month)}、月を指定する`}><span aria-live="polite">{displayMonth(month)}</span></summary>
            <label className="month-select">表示する月
              <input type="month" min="1000-01" max="9999-12" value={month}
                onChange={event => {
                  if (!monthPattern.test(event.target.value)) return;
                  setJumpToEntry(false);
                  setFilterOverdue(false);
                  setMonth(event.target.value);
                }} />
            </label>
          </details>
          <button className="month-arrow" type="button" aria-label="次の月" disabled={month === "9999-12"}
            onClick={() => moveMonth(1)}><span aria-hidden="true">›</span></button>
        </div>
        <div className="payment-total" aria-label="支払額の合計">
          <span>支払い待ち</span><strong>{formatYen(remaining - held)}</strong>
          {held > 0 && <span className="ledger-note payment-breakdown">
            <span>確認待ち {formatYen(held)}</span><span>未払い合計 {formatYen(remaining)}</span>
          </span>}
          {paid > 0 && <span className="ledger-note">支払済み {formatYen(paid)}</span>}
        </div>
      </section>
      <section className="ledger-section payment-section" aria-labelledby="payments-list-title">
        <div className="ledger-section-head">
          <h2 id="payments-list-title" ref={listTitle} tabIndex={-1}>{filterOverdue ? "期限を過ぎた未払い" : "支払明細"}</h2>
          {filterOverdue && <button className="text-button" type="button" onClick={() => { setFilterOverdue(false); focusList(); }}>
            すべての明細を表示
          </button>}
        </div>
        {!filterOverdue && <FixedExpenseForm month={month} mutate={mutate} />}
        {visibleEntries.length ? (
          <ul className="payable-list">
            {visibleEntries.map((entry) => <PayableRow key={entry.id} entry={entry} today={today} mutate={mutate}
              focused={jumpToEntry && entry.order?.id === focusedOrderId} onOpenOrder={onOpenOrder}
              onPaid={filterOverdue ? focusList : undefined} />)}
          </ul>
        ) : <p className="ledger-empty">{filterOverdue ? "期限を過ぎた未払いはありません。" : "この月の支払予定はありません。"}</p>}
      </section>
    </div>
  );
}
