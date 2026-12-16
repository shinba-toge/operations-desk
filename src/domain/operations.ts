import { catalog, demoExpenses, demoOrders, demoPaid, demoStock } from "./demo-data";

export type Photo = "mug" | "tray" | "linen" | `catalog-${"a" | "b"}${number}`;

export type Product = {
  id: string;
  name: string;
  photo: Photo;
  shelf: string;
  supplier: string;
  unit: string;
  target: number;
  lot: number;
  unitPrice: number;
};

export type OrderLine = { productId: string; quantity: number; unitPrice: number };
export type Receipt = { id: string; receivedOn: string; quantities: Record<string, number> };
export type Order = {
  id: string;
  supplier: string;
  createdOn: string;
  lines: OrderLine[];
  receivedOn?: string;
  receipts?: Receipt[];
  invoice?: { amount: number; dueOn: string; review?: { reason: string; at: string } };
};

export type FixedExpense = { id: string; name: string; amount: number; day: number; startMonth?: string };

export type Workspace = {
  version: 1;
  stock: Record<string, number>;
  orders: Order[];
  expenses: FixedExpense[];
  paid: Record<string, string>;
};

export type Suggestion = {
  product: Product;
  stock: number;
  incoming: number;
  shortage: number;
  quantity: number;
  amount: number;
};

export type Payable = {
  id: string;
  kind: "invoice" | "fixed";
  title: string;
  amount: number;
  dueOn: string;
  paidOn?: string;
  order?: Order;
};

export const DEMO_DATE = "2026-12-12";
export const MAX_STOCK = 9999;
export const MAX_YEN = 9_999_999;
const DEMO_MONTH = DEMO_DATE.slice(0, 7);

const MAX_ORDERS = 200;
const MAX_RECEIPTS = 200;
const MAX_EXPENSES = 100;
const MAX_PAYMENTS = 1024;
const MAX_SNAPSHOT_SIZE = 512_000;

export const products = catalog;

const productById = new Map(products.map((product) => [product.id, product]));

export const initialWorkspace: Workspace = {
  version: 1,
  stock: demoStock,
  orders: demoOrders,
  expenses: demoExpenses,
  paid: demoPaid,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isIntegerIn(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function isId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(value);
}

function isMonth(value: unknown): value is string {
  return typeof value === "string" && /^[1-9][0-9]{3}-(0[1-9]|1[0-2])$/.test(value);
}

function lastDayOf(month: string) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
  const month = value.slice(0, 7);
  return isMonth(month) && isIntegerIn(Number(value.slice(8)), 1, lastDayOf(month));
}

function isExpense(value: unknown): value is FixedExpense {
  return isRecord(value) && isId(value.id) &&
    typeof value.name === "string" && value.name.length <= 60 &&
    value.name.trim().length > 0 && !/[\u0000-\u001f\u007f]/u.test(value.name) &&
    isIntegerIn(value.amount, 1, MAX_YEN) && isIntegerIn(value.day, 1, 31) &&
    (value.startMonth === undefined || isMonth(value.startMonth));
}

function isInvoiceReview(value: unknown): value is NonNullable<NonNullable<Order["invoice"]>["review"]> {
  return isRecord(value) && typeof value.reason === "string" && value.reason.length <= 200 &&
    value.reason.trim().length > 0 && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value.reason) && isDate(value.at);
}

function isInvoice(value: unknown): value is NonNullable<Order["invoice"]> {
  return isRecord(value) && isIntegerIn(value.amount, 1, MAX_YEN) && isDate(value.dueOn) &&
    (value.review === undefined || isInvoiceReview(value.review));
}

function isOrderLine(value: unknown, supplier: unknown): value is OrderLine {
  if (!isRecord(value) || typeof value.productId !== "string") return false;
  const product = productById.get(value.productId);
  return product !== undefined && product.supplier === supplier &&
    isIntegerIn(value.quantity, 1, MAX_STOCK) && isIntegerIn(value.unitPrice, 1, MAX_YEN);
}

function isReceipt(value: unknown): value is Receipt {
  if (!isRecord(value) || !isId(value.id) || !isDate(value.receivedOn) || !isRecord(value.quantities)) return false;
  const entries = Object.entries(value.quantities);
  return entries.length <= products.length && entries.every(([id, quantity]) =>
    productById.has(id) && isIntegerIn(quantity, 0, MAX_STOCK)) &&
    entries.some(([, quantity]) => Number(quantity) > 0);
}

function tallyReceipts(receipts: readonly Receipt[], lines: readonly OrderLine[]): Map<string, number> | null {
  const limits = new Map(lines.map(line => [line.productId, line.quantity]));
  const totals = new Map<string, number>();
  for (const receipt of receipts) {
    for (const [id, quantity] of Object.entries(receipt.quantities)) {
      const limit = limits.get(id);
      const total = (totals.get(id) ?? 0) + quantity;
      if (limit === undefined || total > limit) return null;
      totals.set(id, total);
    }
  }
  return totals;
}

function latestReceiptDate(receipts: readonly Receipt[]): string | undefined {
  return receipts.reduce<string | undefined>((latest, receipt) =>
    !latest || receipt.receivedOn > latest ? receipt.receivedOn : latest, undefined);
}

function isOrder(value: unknown): value is Order {
  if (!isRecord(value) || !isId(value.id) || typeof value.supplier !== "string" ||
    !isDate(value.createdOn) || !Array.isArray(value.lines) || value.lines.length === 0 ||
    value.lines.length > products.length) return false;
  const { createdOn, receivedOn } = value;
  if (receivedOn !== undefined && (!isDate(receivedOn) || receivedOn < createdOn)) {
    return false;
  }
  const lines = value.lines;
  if (!lines.every((line): line is OrderLine => isOrderLine(line, value.supplier)) ||
      new Set(lines.map((line) => line.productId)).size !== lines.length) return false;
  const expectedAmount = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  if (expectedAmount > MAX_YEN) return false;
  if (value.invoice !== undefined) {
    if (!isInvoice(value.invoice)) return false;
    if (value.invoice.review && (!receivedOn || value.invoice.amount === expectedAmount || value.invoice.review.at < receivedOn)) return false;
  }
  if (value.receipts === undefined) return true;
  if (!Array.isArray(value.receipts) || !value.receipts.length || value.receipts.length > MAX_RECEIPTS ||
      !value.receipts.every(isReceipt) || value.receipts.some(receipt => receipt.receivedOn < createdOn) ||
      new Set(value.receipts.map(receipt => receipt.id)).size !== value.receipts.length) return false;
  const totals = tallyReceipts(value.receipts, lines);
  if (!totals) return false;
  const isComplete = lines.every(line => totals.get(line.productId) === line.quantity);
  return receivedOn === (isComplete ? latestReceiptDate(value.receipts) : undefined);
}

function hasPayable(orders: readonly Order[], expenses: readonly FixedExpense[], payableId: string) {
  const [kind, id, month, extra] = payableId.split(":");
  if (!isId(id)) return false;
  if (kind === "order" && month === undefined) {
    return orders.some((order) => order.id === id && order.invoice !== undefined);
  }
  return kind === "expense" && extra === undefined && isMonth(month) &&
    expenses.some((expense) => expense.id === id && (expense.startMonth ?? DEMO_MONTH) <= month);
}

function isStock(value: unknown): value is Workspace["stock"] {
  return isRecord(value) && Object.keys(value).length === products.length &&
    products.every((product) => isIntegerIn(value[product.id], 0, MAX_STOCK));
}

const legacyProductIds = ["mug", "tray", "linen"];

function isLegacyStock(value: unknown): value is Workspace["stock"] {
  return isRecord(value) && Object.keys(value).length === legacyProductIds.length &&
    legacyProductIds.every(id => isIntegerIn(value[id], 0, MAX_STOCK));
}

function expandLegacySamples(workspace: Workspace): Workspace {
  const addedOrders = demoOrders.filter(order => order.id !== "tray-order" &&
    !workspace.orders.some(saved => saved.id === order.id)).slice(0, MAX_ORDERS - workspace.orders.length);
  const addedExpenses = demoExpenses.filter(expense => expense.id !== "rent" && expense.id !== "internet" &&
    !workspace.expenses.some(saved => saved.id === expense.id)).slice(0, MAX_EXPENSES - workspace.expenses.length);
  const addedPayments = Object.fromEntries(Object.entries(demoPaid).filter(([id]) =>
    hasPayable(addedOrders, addedExpenses, id)).slice(0, MAX_PAYMENTS - Object.keys(workspace.paid).length));
  return {
    version: 1,
    stock: { ...demoStock, ...workspace.stock },
    orders: [...workspace.orders, ...addedOrders],
    expenses: [...workspace.expenses, ...addedExpenses],
    paid: { ...addedPayments, ...workspace.paid },
  };
}

function isPaymentHistory(value: unknown, orders: Order[], expenses: FixedExpense[]): value is Workspace["paid"] {
  if (!isRecord(value)) return false;
  const payments = Object.entries(value);
  return payments.length <= MAX_PAYMENTS &&
    payments.every(([id, date]) => isDate(date) && hasPayable(orders, expenses, id));
}

export function parseWorkspace(raw: string): Workspace | null {
  if (raw.length > MAX_SNAPSHOT_SIZE) return null;
  let candidate: unknown;
  try {
    candidate = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(candidate) || candidate.version !== 1) return null;
  const { stock, orders, expenses, paid } = candidate;
  const legacy = isLegacyStock(stock);
  if ((!legacy && !isStock(stock)) || !Array.isArray(orders) || orders.length > MAX_ORDERS || !orders.every(isOrder) ||
    !Array.isArray(expenses) || expenses.length > MAX_EXPENSES || !expenses.every(isExpense) ||
    new Set(orders.map((order) => order.id)).size !== orders.length ||
    new Set(expenses.map((expense) => expense.id)).size !== expenses.length ||
    !isPaymentHistory(paid, orders, expenses)) return null;
  const workspace: Workspace = { version: 1, stock, orders, expenses, paid };
  return legacy ? expandLegacySamples(workspace) : workspace;
}

export function receivedCount(order: Order, productId: string): number {
  const line = order.lines.find(item => item.productId === productId);
  if (!line) return 0;
  if (order.receipts) return order.receipts.reduce((total, receipt) => total + (receipt.quantities[productId] ?? 0), 0);
  return order.receivedOn ? line.quantity : 0;
}

export function getOrderReceipts(order: Order): readonly Receipt[] {
  if (order.receipts) return order.receipts;
  if (!order.receivedOn) return [];
  return [{
    id: "legacy-receipt",
    receivedOn: order.receivedOn,
    quantities: Object.fromEntries(order.lines.map(({ productId, quantity }) => [productId, quantity])),
  }];
}

export function outstandingCount(order: Order): number {
  return order.lines.reduce((total, line) => total + line.quantity - receivedCount(order, line.productId), 0);
}

export function incomingCount(workspace: Workspace, productId: string): number {
  return workspace.orders.reduce((incoming, order) => {
    if (order.receivedOn) return incoming;
    const line = order.lines.find(item => item.productId === productId);
    return line ? incoming + line.quantity - receivedCount(order, productId) : incoming;
  }, 0);
}

export function getSuggestions(workspace: Workspace): Suggestion[] {
  return products.flatMap((product) => {
    const stock = workspace.stock[product.id];
    const incoming = incomingCount(workspace, product.id);
    const shortage = product.target - stock - incoming;
    if (shortage <= 0) return [];
    const quantity = Math.ceil(shortage / product.lot) * product.lot;
    return [{ product, stock, incoming, shortage, quantity, amount: quantity * product.unitPrice }];
  });
}

export function setStock(workspace: Workspace, productId: string, count: number): Workspace | null {
  if (!productById.has(productId) || !isIntegerIn(count, 0, MAX_STOCK)) return null;
  if (workspace.stock[productId] === count) return workspace;
  return { ...workspace, stock: { ...workspace.stock, [productId]: count } };
}

export function orderTotal(order: Order): number {
  return order.lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
}

export function placeOrder(workspace: Workspace, supplier: string, id: string, createdOn: string): Workspace | null {
  if (!isId(id) || !isDate(createdOn) || workspace.orders.length >= MAX_ORDERS ||
    workspace.orders.some((order) => order.id === id)) return null;
  const lines = getSuggestions(workspace)
    .filter(({ product }) => product.supplier === supplier)
    .map(({ product, quantity }) => ({ productId: product.id, quantity, unitPrice: product.unitPrice }));
  if (!lines.length) return null;
  const order = { id, supplier, createdOn, lines };
  return { ...workspace, orders: [order, ...workspace.orders] };
}

function replaceOrder(workspace: Workspace, updated: Order): Workspace {
  return { ...workspace, orders: workspace.orders.map((order) => order.id === updated.id ? updated : order) };
}

function applyReceiptUpdate(
  workspace: Workspace, order: Order, receipts: Receipt[], stockChanges: [string, number][],
): Workspace | null {
  const totals = tallyReceipts(receipts, order.lines);
  if (!totals) return null;
  const stock = { ...workspace.stock };
  for (const [productId, change] of stockChanges) {
    const quantity = stock[productId] + change;
    if (!isIntegerIn(quantity, 0, MAX_STOCK)) return null;
    stock[productId] = quantity;
  }

  const updated = { ...order };
  if (receipts.length) updated.receipts = receipts;
  else delete updated.receipts;
  if (order.lines.every(line => totals.get(line.productId) === line.quantity)) {
    updated.receivedOn = latestReceiptDate(receipts);
  } else {
    delete updated.receivedOn;
    if (order.invoice?.review) {
      updated.invoice = { amount: order.invoice.amount, dueOn: order.invoice.dueOn };
    }
  }
  return { ...replaceOrder(workspace, updated), stock };
}

export function recordReceipt(workspace: Workspace, id: string, receipt: Receipt): Workspace | null {
  const order = workspace.orders.find((candidate) => candidate.id === id);
  if (!order || order.receivedOn || !isReceipt(receipt) || receipt.receivedOn < order.createdOn) return null;
  const previousReceipts = order.receipts ?? [];
  if (previousReceipts.length >= MAX_RECEIPTS || previousReceipts.some(saved => saved.id === receipt.id)) return null;
  return applyReceiptUpdate(workspace, order, [...previousReceipts, receipt], Object.entries(receipt.quantities));
}

export function receiveOrder(workspace: Workspace, id: string, date: string): Workspace | null {
  const order = workspace.orders.find(candidate => candidate.id === id);
  if (!order || order.receivedOn) return null;
  const quantities = Object.fromEntries(order.lines.map(line =>
    [line.productId, line.quantity - receivedCount(order, line.productId)] as const).filter(([, count]) => count > 0));
  return recordReceipt(workspace, id, { id: crypto.randomUUID(), receivedOn: date, quantities });
}

const invoiceId = (orderId: string) => `order:${orderId}`;
const expenseId = (id: string, month: string) => `expense:${id}:${month}`;

export function correctReceipt(
  workspace: Workspace, orderId: string, receiptId: string,
  quantities: Record<string, number>, expectedQuantities?: Record<string, number>,
): Workspace | null {
  const order = workspace.orders.find(candidate => candidate.id === orderId);
  if (!order || workspace.paid[invoiceId(orderId)] || !isRecord(quantities)) return null;
  const previousReceipts = getOrderReceipts(order);
  const receipt = previousReceipts.find(candidate => candidate.id === receiptId);
  if (!receipt) return null;

  const previousQuantities = Object.entries(receipt.quantities);
  if (expectedQuantities && (Object.keys(expectedQuantities).length !== previousQuantities.length ||
      previousQuantities.some(([id, quantity]) => expectedQuantities[id] !== quantity))) return null;
  if (Object.entries(quantities).some(([id, quantity]) =>
    !Object.hasOwn(receipt.quantities, id) || !isIntegerIn(quantity, 0, MAX_STOCK))) return null;

  // Keep previously recorded product lines available for a later correction to this same delivery.
  const correctedQuantities = Object.fromEntries(previousQuantities.map(([id]) =>
    [id, Object.hasOwn(quantities, id) ? quantities[id] : 0]));
  const stockChanges = previousQuantities.map(([id, quantity]): [string, number] =>
    [id, correctedQuantities[id] - quantity]);
  if (stockChanges.every(([, change]) => change === 0)) return workspace;

  const keepReceipt = Object.values(correctedQuantities).some(quantity => quantity > 0);
  const receipts = previousReceipts.flatMap(saved => {
    if (saved.id !== receiptId) return [saved];
    return keepReceipt ? [{ ...saved, quantities: correctedQuantities }] : [];
  });
  return applyReceiptUpdate(workspace, order, receipts, stockChanges);
}

export function recordInvoice(
  workspace: Workspace, id: string, amount: number, dueOn: string,
): Workspace | null {
  const order = workspace.orders.find((candidate) => candidate.id === id);
  const invoice = { amount, dueOn };
  if (!order || workspace.paid[invoiceId(id)] || !isInvoice(invoice)) return null;
  if (order.invoice?.amount !== amount) return replaceOrder(workspace, { ...order, invoice });
  if (order.invoice.dueOn === dueOn) return workspace;
  return replaceOrder(workspace, { ...order, invoice: { ...order.invoice, dueOn } });
}

export function invoiceHold(order: Order): "awaiting-receipt" | "needs-review" | null {
  if (!order.invoice) return null;
  if (outstandingCount(order) > 0) return "awaiting-receipt";
  if (order.invoice.amount !== orderTotal(order) && !order.invoice.review) return "needs-review";
  return null;
}

export function reviewInvoiceDifference(workspace: Workspace, id: string, reason: string, date: string): Workspace | null {
  const order = workspace.orders.find(candidate => candidate.id === id);
  const review = { reason: reason.trim(), at: date };
  if (!order?.invoice || workspace.paid[invoiceId(id)] || invoiceHold(order) !== "needs-review" ||
      !isInvoiceReview(review) || date < (order.receivedOn ?? order.createdOn)) return null;
  return replaceOrder(workspace, { ...order, invoice: { ...order.invoice, review } });
}

export function addExpense(workspace: Workspace, expense: FixedExpense): Workspace | null {
  const candidate = { ...expense, name: expense.name.trim() };
  if (!isExpense(candidate) || workspace.expenses.length >= MAX_EXPENSES ||
    workspace.expenses.some(({ id }) => id === expense.id)) return null;
  return { ...workspace, expenses: [...workspace.expenses, candidate] };
}

function invoiceTitle(order: Order): string {
  const firstProduct = productById.get(order.lines[0]?.productId);
  if (!firstProduct) return `${order.supplier}への仕入れ`;
  const moreItems = order.lines.length > 1 ? `ほか${order.lines.length - 1}品目` : "";
  return `${firstProduct.name}${moreItems}の仕入れ`;
}

export function getPayables(workspace: Workspace, month: string): Payable[] {
  if (!isMonth(month)) return [];
  const invoices: Payable[] = workspace.orders.flatMap((order) => {
    if (!order.invoice || !order.invoice.dueOn.startsWith(month)) return [];
    const id = invoiceId(order.id);
    const { amount, dueOn } = order.invoice;
    return [{ id, kind: "invoice", title: invoiceTitle(order), amount, dueOn, paidOn: workspace.paid[id], order }];
  });
  const expenses: Payable[] = workspace.expenses.filter(expense => (expense.startMonth ?? DEMO_MONTH) <= month).map((expense) => {
    const id = expenseId(expense.id, month);
    const day = Math.min(expense.day, lastDayOf(month));
    return {
      id, kind: "fixed", title: expense.name, amount: expense.amount,
      dueOn: `${month}-${String(day).padStart(2, "0")}`, paidOn: workspace.paid[id],
    };
  });
  return [...invoices, ...expenses].sort((left, right) => left.dueOn.localeCompare(right.dueOn));
}

export function markPaid(workspace: Workspace, payableId: string, date: string): Workspace | null {
  if (!isDate(date) || workspace.paid[payableId] || Object.keys(workspace.paid).length >= MAX_PAYMENTS ||
    !hasPayable(workspace.orders, workspace.expenses, payableId)) return null;
  const order = workspace.orders.find(candidate => invoiceId(candidate.id) === payableId);
  if (order && (invoiceHold(order) || date < (order.invoice?.review?.at ?? order.receivedOn ?? order.createdOn))) return null;
  return { ...workspace, paid: { ...workspace.paid, [payableId]: date } };
}

export function undoPayment(workspace: Workspace, payableId: string): Workspace | null {
  if (!Object.hasOwn(workspace.paid, payableId)) return null;
  const paid = { ...workspace.paid };
  delete paid[payableId];
  return { ...workspace, paid };
}
