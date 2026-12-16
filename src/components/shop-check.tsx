import type { RefObject } from "react";
import {
  DEMO_DATE, getPayables, getSuggestions, invoiceHold, orderTotal, outstandingCount,
  products, receivedCount, type Order, type Workspace,
} from "@/domain/operations";
import { supplierName } from "@/domain/supplier-name";
import { ProductPhoto } from "./product-photo";

type OrderFlag = {
  order: Order;
  type: "receipt" | "invoice";
};

const money = new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" });
const signedMoney = new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY", signDisplay: "exceptZero" });
const dateLabel = (date: string) => `${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}日`;
const productMap = new Map(products.map(product => [product.id, product]));

function focusFlags(workspace: Workspace): OrderFlag[] {
  return workspace.orders
    .flatMap<OrderFlag>(order => {
      const unpaid = !workspace.paid[`order:${order.id}`];
      const hold = unpaid ? invoiceHold(order) : null;
      if (hold === "needs-review") return [{ order, type: "invoice" }];
      if (hold === "awaiting-receipt" || (order.receipts?.length && outstandingCount(order) > 0)) {
        return [{ order, type: "receipt" }];
      }
      return [];
    })
    .sort((a, b) => (a.order.invoice?.dueOn ?? "9999-12-31").localeCompare(b.order.invoice?.dueOn ?? "9999-12-31"));
}

function OrderCheck({ flag, onReview }: { flag: OrderFlag; onReview: (flag: OrderFlag) => void }) {
  const { order, type } = flag;
  const receivedSingle = order.lines.length === 1;
  const line = order.lines[0];
  const product = productMap.get(line.productId);
  const amount = order.invoice?.amount ?? 0;
  const forecast = orderTotal(order);
  const remainder = outstandingCount(order);
  const units = product?.unit ?? "点";
  const title = receivedSingle && product ? product.name : `${supplierName(order.supplier)}への仕入れ`;
  const waitingItems = order.lines.filter(item => receivedCount(order, item.productId) < item.quantity).length;
  const facts = type === "invoice"
    ? [["発注額", money.format(forecast)], ["請求額", money.format(amount)], ["差額", signedMoney.format(amount - forecast)]]
    : receivedSingle
      ? [["発注", `${line.quantity}${units}`], ["入荷済み", `${receivedCount(order, line.productId)}${units}`], ["残り", `${remainder}${units}`]]
      : [["発注", `${order.lines.length}品目`], ["全数入荷済み", `${order.lines.length - waitingItems}品目`], ["入荷待ち", `${waitingItems}品目`]];

  return <li className="check-row">
    {product && <ProductPhoto kind={product.photo} className="check-photo" />}
    <div className="check-description">
      <span className="check-reason">{type === "receipt" ? "入荷待ち" : "請求額に差あり"}</span>
      <h4>{title}</h4>
      <dl className="check-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {order.invoice && <p className="check-date">
        {order.invoice.dueOn < DEMO_DATE ? "期限超過 " : "支払期限 "}
        <time dateTime={order.invoice.dueOn}>{dateLabel(order.invoice.dueOn)}</time>
      </p>}
    </div>
    <button className="button secondary check-action" type="button"
      aria-label={`${title}の${type === "receipt" ? "入荷を確認" : "請求差額を確認"}`}
      onClick={() => onReview(flag)}>{type === "receipt" ? "入荷を確認" : "差額を確認"}</button>
  </li>;
}

export function ShopCheck({ workspace, reviewOrder, showStock, showPurchases, showPayments, heading }: {
  workspace: Workspace;
  reviewOrder: (view: "purchases" | "payments", orderId: string) => void;
  showStock: (filter: "all" | "absent") => void;
  showPurchases: () => void;
  showPayments: (overdueOnly?: boolean) => void;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const flags = focusFlags(workspace);
  const absent = products.filter(product => workspace.stock[product.id] === 0);
  const reorder = getSuggestions(workspace);
  const unpaid = getPayables(workspace, DEMO_DATE.slice(0, 7)).filter(entry => !entry.paidOn);
  const overdue = unpaid.filter(entry => entry.dueOn < DEMO_DATE);
  const overdueHeld = overdue.filter(entry => entry.order && invoiceHold(entry.order));
  const overdueAmount = overdue.reduce((total, entry) => total + entry.amount, 0);
  const heldAmount = overdueHeld.reduce((total, entry) => total + entry.amount, 0);
  const nextDue = unpaid.find(entry => entry.dueOn >= DEMO_DATE && (!entry.order || !invoiceHold(entry.order)));
  const firstOverdue = overdue[0];

  function onReview(flag: OrderFlag) {
    reviewOrder(flag.type === "receipt" ? "purchases" : "payments", flag.order.id);
  }

  const overdueSummary = firstOverdue && <section className="shop-overview-item overdue-overview" aria-labelledby="overdue-overview-title">
    <h3 id="overdue-overview-title">今月の期限超過</h3>
    <p>{overdue.length}件 · {money.format(overdueAmount)}</p>
    {overdueHeld.length > 0 && <dl className="overdue-breakdown">
      <div><dt>支払い待ち</dt><dd>{overdue.length - overdueHeld.length}件 · {money.format(overdueAmount - heldAmount)}</dd></div>
      <div><dt>確認待ち</dt><dd>{overdueHeld.length}件 · {money.format(heldAmount)}</dd></div>
    </dl>}
    <button type="button" className="text-button" onClick={() => {
      if (overdue.length === 1 && firstOverdue.order) reviewOrder("payments", firstOverdue.order.id);
      else showPayments(true);
    }}>期限を過ぎた支払いを見る</button>
  </section>;

  return <div className="shop-check">
    <div className="shop-check-heading">
      <h2 ref={heading} tabIndex={-1}>今日の確認</h2>
      <time dateTime={DEMO_DATE}>{dateLabel(DEMO_DATE)}</time>
    </div>
    <section className="order-checks" aria-labelledby="checks-title">
      <div className="check-section-title">
        <h3 id="checks-title">入荷と請求</h3>
        <span>{flags.length}件を確認</span>
      </div>
      {flags.length > 0
        ? <ul className="check-list">
          {flags.slice(0, 4).map(flag => <OrderCheck key={flag.order.id} flag={flag} onReview={onReview} />)}
        </ul>
        : <p className="check-empty">入荷数や請求額で、確認が必要な記録はありません。</p>}
      {flags.length > 4 && <details className="check-more">
        <summary>残り{flags.length - 4}件を表示</summary>
        <ul className="check-list">{flags.slice(4).map(flag => <OrderCheck key={flag.order.id} flag={flag} onReview={onReview} />)}</ul>
      </details>}
    </section>
    <div className="shop-overview" aria-label="在庫と支払いの状況">
      {overdueSummary}
      <section className="shop-overview-item">
        <h3>棚の在庫 <span>{products.length}品目</span></h3>
        <p>{absent.length ? `在庫なし ${absent.length}品目` : "在庫なしの商品はありません"}</p>
        <button type="button" className="text-button" onClick={() => showStock(absent.length ? "absent" : "all")}>
          {absent.length ? "在庫がない商品を見る" : "店内の棚を見る"}
        </button>
      </section>
      <section className="shop-overview-item">
        <h3>補充候補</h3>
        <p>{reorder.length ? `${reorder.length}品目 · ${money.format(reorder.reduce((sum, item) => sum + item.amount, 0))}` : "補充を急ぐ商品はありません"}</p>
        <button type="button" className="text-button" onClick={showPurchases}>補充候補を見る</button>
      </section>
      {!firstOverdue && <section className="shop-overview-item next-payment-overview">
        <h3>今月の次の支払い</h3>
        <p>{nextDue ? `${dateLabel(nextDue.dueOn)} · ${money.format(nextDue.amount)}` : "今月の予定はありません"}</p>
        <button type="button" className="text-button" onClick={() => showPayments()}>支払予定を見る</button>
      </section>}
    </div>
  </div>;
}
