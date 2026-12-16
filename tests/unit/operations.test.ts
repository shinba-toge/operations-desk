import { describe, expect, it } from "vitest";
import {
  DEMO_DATE,
  addExpense,
  correctReceipt,
  getOrderReceipts,
  getPayables,
  getSuggestions,
  incomingCount,
  initialWorkspace,
  invoiceHold,
  markPaid,
  orderTotal,
  outstandingCount,
  parseWorkspace,
  placeOrder,
  products,
  receiveOrder,
  receivedCount,
  recordInvoice,
  recordReceipt,
  reviewInvoiceDifference,
  setStock,
  undoPayment,
} from "../../src/domain/operations";

const orderId = "test-order";
const placeMugs = () => placeOrder(initialWorkspace, "青窯", orderId, DEMO_DATE)!;

describe("棚から発注・支払まで", () => {
  it("残数、入荷予定、発注単位から補充数を出す", () => {
    expect(products.length).toBe(24);
    expect(products.map((product) => product.id)).toEqual(expect.arrayContaining(["mug", "tray", "linen"]));
    expect(incomingCount(initialWorkspace, "tray")).toBe(6);
    expect(incomingCount(initialWorkspace, "linen")).toBe(0);
    expect(getSuggestions(initialWorkspace).filter(({ product }) => product.id === "mug")).toEqual([
      {
        product: products[0],
        stock: 2,
        incoming: 0,
        shortage: 4,
        quantity: 6,
        amount: 4800,
      },
    ]);
    const fullShelf = setStock(initialWorkspace, "mug", 6)!;
    expect(getSuggestions(fullShelf).some(({ product }) => product.id === "mug")).toBe(false);
    expect(initialWorkspace.stock.mug).toBe(2);
    expect(setStock(initialWorkspace, "tray", 4)).toBe(initialWorkspace);
  });

  it("発注を保存すると入荷予定に入り、受領の記録は在庫に一度だけ反映する", () => {
    const ordered = placeMugs();
    const mugOrder = ordered.orders.find((order) => order.id === orderId)!;
    expect(orderTotal(mugOrder)).toBe(4800);
    expect(mugOrder.lines).toEqual([{ productId: "mug", quantity: 6, unitPrice: 800 }]);
    expect(ordered.stock.mug).toBe(2);
    expect(incomingCount(ordered, "mug")).toBe(6);
    expect(getSuggestions(ordered).some(({ product }) => product.id === "mug")).toBe(false);
    expect(placeOrder(ordered, "青窯", "another-order", DEMO_DATE)).toBeNull();

    const recounted = setStock(ordered, "mug", 1)!;
    const received = receiveOrder(recounted, orderId, "2026-12-14")!;
    expect(received.stock.mug).toBe(7);
    expect(incomingCount(received, "mug")).toBe(0);
    expect(receiveOrder(received, orderId, "2026-12-14")).toBeNull();
    expect(ordered.stock.mug).toBe(2);
    expect(parseWorkspace(JSON.stringify(received))).toEqual(received);
  });

  it("発注見込みと請求額を保持し、支払後は金額を確定する", () => {
    const ordered = placeMugs();
    const provisional = recordInvoice(ordered, orderId, 4800, "2026-12-18")!;
    const invoiced = recordInvoice(provisional, orderId, 5400, "2026-12-18")!;
    const payables = getPayables(invoiced, "2026-12");
    expect(payables.map(({ amount }) => amount)).toEqual(expect.arrayContaining([5400, 4400, 55000]));
    const payable = payables.find(({ id }) => id === "order:test-order")!;
    expect(payable).toMatchObject({ id: "order:test-order", kind: "invoice", dueOn: "2026-12-18" });
    expect(orderTotal(payable.order!)).toBe(4800);

    expect(invoiceHold(payable.order!)).toBe("awaiting-receipt");
    expect(markPaid(invoiced, payable.id, "2026-12-16")).toBeNull();
    const received = receiveOrder(invoiced, orderId, "2026-12-15")!;
    expect(invoiceHold(received.orders.find(({ id }) => id === orderId)!)).toBe("needs-review");
    expect(markPaid(received, payable.id, "2026-12-16")).toBeNull();
    expect(reviewInvoiceDifference(received, orderId, "  ", "2026-12-16")).toBeNull();
    expect(reviewInvoiceDifference(received, orderId, "送料を確認", "2026-12-14")).toBeNull();
    const reviewed = reviewInvoiceDifference(received, orderId, "  送料を確認  ", "2026-12-16")!;
    expect(reviewed.orders.find(({ id }) => id === orderId)!.invoice?.review).toEqual({ reason: "送料を確認", at: "2026-12-16" });
    expect(invoiceHold(reviewed.orders.find(({ id }) => id === orderId)!)).toBeNull();
    expect(recordInvoice(reviewed, orderId, 5400, "2026-12-18")).toBe(reviewed);
    const rescheduled = recordInvoice(reviewed, orderId, 5400, "2026-12-19")!;
    expect(rescheduled.orders.find(({ id }) => id === orderId)!.invoice?.review).toEqual({ reason: "送料を確認", at: "2026-12-16" });
    const amended = recordInvoice(reviewed, orderId, 5600, "2026-12-18")!;
    expect(invoiceHold(amended.orders.find(({ id }) => id === orderId)!)).toBe("needs-review");
    expect(markPaid(reviewed, payable.id, "2026-12-15")).toBeNull();
    const paid = markPaid(reviewed, payable.id, "2026-12-16")!;
    expect(getPayables(paid, "2026-12").find(({ id }) => id === payable.id)?.paidOn).toBe("2026-12-16");
    const undone = undoPayment(paid, payable.id)!;
    expect(undone).toEqual(reviewed);
    expect(undoPayment(undone, payable.id)).toBeNull();
    expect(payable.paidOn).toBeUndefined();
    expect(markPaid(paid, payable.id, "2026-12-16")).toBeNull();
    expect(recordInvoice(paid, orderId, 6000, "2026-12-18")).toBeNull();
    expect(parseWorkspace(JSON.stringify(paid))).toEqual(paid);
  });

  it("請求額と発注額が一致して全数が届いたときは差額メモが不要", () => {
    const ordered = placeMugs();
    const invoiced = recordInvoice(ordered, orderId, 4800, "2026-12-18")!;
    expect(markPaid(invoiced, "order:test-order", DEMO_DATE)).toBeNull();
    const received = receiveOrder(invoiced, orderId, DEMO_DATE)!;
    const paid = markPaid(received, "order:test-order", DEMO_DATE);
    expect(paid?.paid["order:test-order"]).toBe(DEMO_DATE);
  });

  it("入荷前の請求と月末の固定費を別々に管理し、支払状態は月ごとに独立する", () => {
    const withExpense = addExpense(initialWorkspace, { id: "water", name: "  水道代  ", amount: 2400, day: 31, startMonth: "2027-02" })!;
    expect(getPayables(withExpense, "2027-01").some(item => item.title === "水道代")).toBe(false);
    expect(markPaid(withExpense, "expense:water:2027-01", DEMO_DATE)).toBeNull();
    const expense = getPayables(withExpense, "2027-02").find((item) => item.id === "expense:water:2027-02")!;
    expect(expense).toMatchObject({ title: "水道代", dueOn: "2027-02-28", amount: 2400 });
    const paid = markPaid(withExpense, expense.id, "2027-02-28")!;
    expect(getPayables(paid, "2027-02").find((item) => item.id === expense.id)?.paidOn).toBe("2027-02-28");
    expect(getPayables(paid, "2027-03").find((item) => item.title === "水道代")?.paidOn).toBeUndefined();
    expect(getPayables(paid, "2028-02").find((item) => item.title === "水道代")?.dueOn).toBe("2028-02-29");
    expect(parseWorkspace(JSON.stringify(paid))).toEqual(paid);
  });

  it("一部だけ届いた商品は受取数と入荷待ち数を分け、同じ便を二度受け取らない", () => {
    const ordered = placeMugs();
    const half = { id: "shipment-1", receivedOn: "2026-12-13", quantities: { mug: 3 } };
    const partial = recordReceipt(ordered, orderId, half)!;
    const partialOrder = partial.orders.find(({ id }) => id === orderId)!;
    expect(receivedCount(partialOrder, "mug")).toBe(3);
    expect(receivedCount(partialOrder, "constructor")).toBe(0);
    expect(outstandingCount(partialOrder)).toBe(3);
    expect(incomingCount(partial, "mug")).toBe(3);
    expect(partial.stock.mug).toBe(5);
    expect(partialOrder.receivedOn).toBeUndefined();
    expect(recordReceipt(partial, orderId, half)).toBeNull();
    expect(recordReceipt(partial, orderId, { ...half, id: "shipment-2", quantities: { mug: 4 } })).toBeNull();
    expect(recordReceipt(partial, orderId, { ...half, id: "shipment-2", quantities: { mug: 0 } })).toBeNull();
    expect(recordReceipt(partial, orderId, { ...half, id: "shipment-2", quantities: { tray: 1 } })).toBeNull();
    expect(parseWorkspace(JSON.stringify(partial))).toEqual(partial);
    const full = receiveOrder(partial, orderId, "2026-12-14")!;
    const fullOrder = full.orders.find(({ id }) => id === orderId)!;
    expect(fullOrder.receivedOn).toBe("2026-12-14");
    expect(receivedCount(fullOrder, "mug")).toBe(6);
    expect(outstandingCount(fullOrder)).toBe(0);
    expect(full.stock.mug).toBe(8);
    expect(parseWorkspace(JSON.stringify(full))).toEqual(full);
  });
});

describe("入荷記録の訂正", () => {
  const first = { id: "shipment-1", receivedOn: "2026-12-13", quantities: { mug: 3 } };
  const second = { id: "shipment-2", receivedOn: "2026-12-15", quantities: { mug: 3 } };
  const partial = () => recordReceipt(placeMugs(), orderId, first)!;

  it("分納を訂正すると在庫差分だけを反映し、他の便と請求額を保持する", () => {
    const invoiced = recordInvoice(partial(), orderId, 5400, "2026-12-18")!;
    const received = recordReceipt(invoiced, orderId, second)!;
    const reviewed = reviewInvoiceDifference(received, orderId, "送料を確認", "2026-12-16")!;
    const corrected = correctReceipt(reviewed, orderId, first.id, { mug: 2 }, first.quantities)!;
    const correctedOrder = corrected.orders.find(({ id }) => id === orderId)!;

    expect(corrected.stock.mug).toBe(7);
    expect(reviewed.stock.mug).toBe(8);
    expect(getOrderReceipts(correctedOrder)).toEqual([{ ...first, quantities: { mug: 2 } }, second]);
    expect(correctedOrder.receivedOn).toBeUndefined();
    expect(incomingCount(corrected, "mug")).toBe(1);
    expect(correctedOrder.invoice).toEqual({ amount: 5400, dueOn: "2026-12-18" });
    expect(invoiceHold(correctedOrder)).toBe("awaiting-receipt");
    expect(markPaid(corrected, "order:test-order", "2026-12-16")).toBeNull();
    expect(correctReceipt(corrected, orderId, first.id, { mug: 2 }, first.quantities)).toBeNull();
    expect(correctReceipt(corrected, orderId, first.id, { mug: 2 })).toBe(corrected);
    expect(parseWorkspace(JSON.stringify(corrected))).toEqual(corrected);

    const restored = correctReceipt(corrected, orderId, first.id, { mug: 3 }, { mug: 2 })!;
    const restoredOrder = restored.orders.find(({ id }) => id === orderId)!;
    expect(restoredOrder.receivedOn).toBe(second.receivedOn);
    expect(invoiceHold(restoredOrder)).toBe("needs-review");
  });

  it("一つの商品の入荷数を0にしても、同じ便に残る商品と後の再訂正を保持する", () => {
    const order = initialWorkspace.orders.find(({ id }) => id === "coaster-dec")!;
    const [legacy] = getOrderReceipts(order);
    expect(legacy).toEqual({
      id: "legacy-receipt", receivedOn: "2026-12-04", quantities: { "cork-coaster": 6, "wooden-spoon": 6 },
    });
    expect(correctReceipt(initialWorkspace, order.id, legacy.id, {})).toBeNull();
    const unpaid = undoPayment(initialWorkspace, `order:${order.id}`)!;
    const recounted = setStock(unpaid, "wooden-spoon", 6)!;
    const corrected = correctReceipt(recounted, order.id, legacy.id, { "cork-coaster": 4 }, legacy.quantities)!;
    const correctedOrder = corrected.orders.find(({ id }) => id === order.id)!;
    expect(corrected.stock["cork-coaster"]).toBe(4);
    expect(corrected.stock["wooden-spoon"]).toBe(0);
    expect(getOrderReceipts(correctedOrder)[0].quantities).toEqual({ "cork-coaster": 4, "wooden-spoon": 0 });
    expect(parseWorkspace(JSON.stringify(corrected))).toEqual(corrected);
    expect(correctReceipt(corrected, order.id, legacy.id, {
      "cork-coaster": 4, "wooden-spoon": 1,
    })?.stock["wooden-spoon"]).toBe(1);
  });

  it("全品0の訂正で便を取り消し、再入荷の便には前と異なるIDを使う", () => {
    const received = receiveOrder(placeMugs(), orderId, DEMO_DATE)!;
    const [original] = getOrderReceipts(received.orders.find(({ id }) => id === orderId)!);
    const corrected = correctReceipt(received, orderId, original.id, { mug: 0 }, original.quantities)!;
    expect(corrected.stock.mug).toBe(2);
    expect(getOrderReceipts(corrected.orders.find(({ id }) => id === orderId)!)).toEqual([]);
    expect(incomingCount(corrected, "mug")).toBe(6);
    expect(parseWorkspace(JSON.stringify(corrected))).toEqual(corrected);
    const reentered = receiveOrder(corrected, orderId, DEMO_DATE)!;
    expect(getOrderReceipts(reentered.orders.find(({ id }) => id === orderId)!)[0].id).not.toBe(original.id);
    expect(correctReceipt(reentered, orderId, original.id, { mug: 0 }, original.quantities)).toBeNull();
  });

  it("発注量、商品、在庫の上限・下限を越える訂正は拒否する", () => {
    const workspace = partial();
    expect(correctReceipt(workspace, orderId, first.id, { mug: -1 })).toBeNull();
    expect(correctReceipt(workspace, orderId, first.id, { mug: 2.5 })).toBeNull();
    expect(correctReceipt(workspace, orderId, first.id, { mug: 7 })).toBeNull();
    expect(correctReceipt(workspace, orderId, first.id, { tray: 0 })).toBeNull();
    expect(correctReceipt(workspace, "unknown", first.id, {})).toBeNull();
    expect(correctReceipt(setStock(workspace, "mug", 0)!, orderId, first.id, { mug: 2 })).toBeNull();
    expect(correctReceipt(setStock(workspace, "mug", 9999)!, orderId, first.id, { mug: 4 })).toBeNull();
    expect(correctReceipt(recordReceipt(workspace, orderId, second)!, orderId, first.id, { mug: 4 })).toBeNull();
  });
});

describe("操作の境界", () => {
  it.each([-1, 1.2, 10000, Number.NaN])("棚の不正な残数 %s は変更しない", (count) => {
    expect(setStock(initialWorkspace, "mug", count)).toBeNull();
    expect(setStock(initialWorkspace, "unknown", 2)).toBeNull();
  });

  it("仕入先、IDの再利用と存在しない日付を拒否する", () => {
    const ordered = placeMugs();
    expect(placeOrder(initialWorkspace, "知らない店", orderId, DEMO_DATE)).toBeNull();
    expect(placeOrder(initialWorkspace, "青窯", "x:x", DEMO_DATE)).toBeNull();
    expect(placeOrder(initialWorkspace, "青窯", orderId, "2026-02-29")).toBeNull();
    expect(placeOrder(setStock(ordered, "mug", 0)!, "青窯", orderId, DEMO_DATE)).toBeNull();
    expect(receiveOrder(ordered, orderId, "2026-12-11")).toBeNull();
    expect(receiveOrder(ordered, "unknown", DEMO_DATE)).toBeNull();
    expect(receiveOrder(setStock(ordered, "mug", 9999)!, orderId, DEMO_DATE)).toBeNull();
    expect(recordInvoice(ordered, orderId, 5400.5, "2026-12-18")).toBeNull();
    expect(recordInvoice(ordered, orderId, 5400, "2026-12-32")).toBeNull();
    expect(recordInvoice(ordered, "unknown", 5400, "2026-12-18")).toBeNull();
    expect(getPayables(ordered, "2026-13")).toEqual([]);
    expect(markPaid(ordered, "order:test-order", DEMO_DATE)).toBeNull();
    expect(markPaid(ordered, "expense:rent:2026-12", "not-date")).toBeNull();
    expect(markPaid(ordered, "expense:unknown:2026-12", DEMO_DATE)).toBeNull();
    expect(markPaid(ordered, "invoice:test-order", DEMO_DATE)).toBeNull();
  });

  it("無効または重複する固定費の追加を拒否する", () => {
    expect(addExpense(initialWorkspace, { id: "better-rent", name: " ", amount: 1, day: 20 })).toBeNull();
    expect(addExpense(initialWorkspace, { id: "better-rent", name: "家賃", amount: 0, day: 20 })).toBeNull();
    expect(addExpense(initialWorkspace, { id: "better-rent", name: "家賃", amount: 1, day: 0 })).toBeNull();
    expect(addExpense(initialWorkspace, initialWorkspace.expenses[0])).toBeNull();
  });
});

describe("保存の境界", () => {
  it("旧版の棚数、購入、支払済みでも入荷前だった請求を保持して、追加商品を表示する", () => {
    const oldOrder = {
      id: "my-order", supplier: "青窯", createdOn: DEMO_DATE,
      lines: [{ productId: "mug", quantity: 6, unitPrice: 800 }],
      invoice: { amount: 5000, dueOn: "2026-12-18" },
    };
    const old = {
      version: 1, stock: { mug: 5, tray: 4, linen: 8 }, orders: [oldOrder], expenses: [],
      paid: { "order:my-order": DEMO_DATE },
    };
    const migrated = parseWorkspace(JSON.stringify(old))!;
    expect(migrated.stock.mug).toBe(5);
    expect(Object.keys(migrated.stock)).toHaveLength(24);
    expect(migrated.orders).toContainEqual(oldOrder);
    expect(migrated.orders.some(({ id }) => id === "bag-restock")).toBe(true);
    expect(migrated.paid["order:my-order"]).toBe(DEMO_DATE);
    expect(parseWorkspace(JSON.stringify(migrated))).toEqual(migrated);
  });
  it("破損データや未対応の形式を拒否する", () => {
    expect(parseWorkspace("破損")).toBeNull();
    expect(parseWorkspace("null")).toBeNull();
    expect(parseWorkspace(JSON.stringify({ ...initialWorkspace, version: 2 }))).toBeNull();
    expect(parseWorkspace(JSON.stringify({ ...initialWorkspace, stock: { mug: 2, tray: 4 } }))).toBeNull();
    expect(parseWorkspace(JSON.stringify({ ...initialWorkspace, stock: { ...initialWorkspace.stock, gift: 1 } }))).toBeNull();
    expect(parseWorkspace(JSON.stringify({ ...initialWorkspace, paid: [] }))).toBeNull();
    expect(parseWorkspace(JSON.stringify(initialWorkspace))).toEqual(initialWorkspace);
  });

  it("参照、金額、状態の矛盾を拒否する", () => {
    const ordered = placeMugs();
    const current = ordered.orders.find((order) => order.id === orderId)!;
    const withOrder = (edit: object) => ({ ...ordered, orders: [{ ...current, ...edit }] });
    const reject = (value: object) => expect(parseWorkspace(JSON.stringify(value))).toBeNull();
    reject(withOrder({ lines: [] }));
    reject(withOrder({ lines: [null] }));
    reject(withOrder({ lines: [{ ...current.lines[0], productId: "tray" }] }));
    reject(withOrder({ lines: [{ ...current.lines[0], quantity: -3 }] }));
    reject(withOrder({ lines: [...current.lines, ...current.lines] }));
    reject(withOrder({ createdOn: "2026-02-30" }));
    reject(withOrder({ receivedOn: "2026-12-11" }));
    reject(withOrder({ invoice: { amount: 0, dueOn: "2026-12-18" } }));
    reject(withOrder({ invoice: { amount: 5400, dueOn: "2027-02-29" } }));
    const receipt = { id: "delivery-1", receivedOn: DEMO_DATE, quantities: { mug: 3 } };
    reject(withOrder({ receipts: [] }));
    reject(withOrder({ receipts: [receipt, receipt] }));
    reject(withOrder({ receipts: [{ ...receipt, quantities: { mug: 7 } }] }));
    reject(withOrder({ receipts: [receipt], receivedOn: DEMO_DATE }));
    reject(withOrder({ invoice: { amount: 5400, dueOn: "2026-12-18", review: { reason: "", at: DEMO_DATE } } }));
    reject({ ...ordered, orders: [current, current] });
    reject({ ...ordered, expenses: [initialWorkspace.expenses[0], initialWorkspace.expenses[0]] });
    reject({ ...ordered, paid: { "order:test-order": DEMO_DATE } });
    reject({ ...ordered, paid: { "expense:rent:2027-13": DEMO_DATE } });
    reject({ ...ordered, paid: { "expense:rent:2027-01": "not-date" } });
  });
});
