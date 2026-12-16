import type { FixedExpense, Order, Product, Workspace } from "./operations";

export const catalog: readonly Product[] = [
  {
    id: "mug", name: "青いマグカップ", photo: "mug", shelf: "窓際の棚",
    supplier: "青窯", unit: "個", target: 6, lot: 6, unitPrice: 800,
  },
  {
    id: "tray", name: "白いトレー", photo: "tray", shelf: "窓際の棚",
    supplier: "琺瑯商店", unit: "個", target: 8, lot: 6, unitPrice: 1100,
  },
  {
    id: "coffee-filter", name: "コーヒーフィルター", photo: "catalog-a0", shelf: "窓際の棚",
    supplier: "コーヒー用品店", unit: "箱", target: 10, lot: 6, unitPrice: 160,
  },
  {
    id: "brass-scoop", name: "真ちゅうの計量スプーン", photo: "catalog-a1", shelf: "窓際の棚",
    supplier: "台所道具店", unit: "本", target: 5, lot: 4, unitPrice: 370,
  },
  {
    id: "tumbler", name: "小さなガラスコップ", photo: "catalog-a2", shelf: "窓際の棚",
    supplier: "ガラス用品店", unit: "個", target: 12, lot: 6, unitPrice: 430,
  },
  {
    id: "saucer", name: "クリーム色の小皿", photo: "catalog-a3", shelf: "窓際の棚",
    supplier: "青窯", unit: "枚", target: 10, lot: 4, unitPrice: 450,
  },
  {
    id: "wooden-spoon", name: "木のスプーン", photo: "catalog-a4", shelf: "窓際の棚",
    supplier: "台所道具店", unit: "本", target: 8, lot: 6, unitPrice: 210,
  },
  {
    id: "green-bowl", name: "緑の小鉢", photo: "catalog-a5", shelf: "窓際の棚",
    supplier: "青窯", unit: "個", target: 6, lot: 4, unitPrice: 610,
  },
  {
    id: "stoneware-cup", name: "しま模様の湯のみ", photo: "catalog-a6", shelf: "窓際の棚",
    supplier: "青窯", unit: "個", target: 8, lot: 4, unitPrice: 550,
  },
  {
    id: "cork-coaster", name: "コルクのコースター", photo: "catalog-a7", shelf: "窓際の棚",
    supplier: "台所道具店", unit: "枚", target: 12, lot: 6, unitPrice: 180,
  },
  {
    id: "utensil-stand", name: "白い道具立て", photo: "catalog-a8", shelf: "窓際の棚",
    supplier: "琺瑯商店", unit: "個", target: 6, lot: 3, unitPrice: 880,
  },
  {
    id: "linen", name: "リネンクロス", photo: "linen", shelf: "布小物の棚",
    supplier: "リネン工房", unit: "枚", target: 6, lot: 4, unitPrice: 650,
  },
  {
    id: "tea-towel-small", name: "ベージュのクロス（小）", photo: "catalog-b0", shelf: "布小物の棚",
    supplier: "リネン工房", unit: "枚", target: 8, lot: 4, unitPrice: 450,
  },
  {
    id: "tea-towel-large", name: "ベージュのクロス（大）", photo: "catalog-b0", shelf: "布小物の棚",
    supplier: "リネン工房", unit: "枚", target: 6, lot: 4, unitPrice: 690,
  },
  {
    id: "olive-pouch", name: "緑のポーチ", photo: "catalog-b1", shelf: "布小物の棚",
    supplier: "布小物店", unit: "個", target: 8, lot: 4, unitPrice: 680,
  },
  {
    id: "linen-coaster", name: "しま模様の布コースター", photo: "catalog-b2", shelf: "布小物の棚",
    supplier: "リネン工房", unit: "枚", target: 10, lot: 5, unitPrice: 280,
  },
  {
    id: "pencil-case", name: "紺のペンケース", photo: "catalog-b5", shelf: "布小物の棚",
    supplier: "布小物店", unit: "個", target: 6, lot: 3, unitPrice: 540,
  },
  {
    id: "paper-bag", name: "茶色の紙袋（小）", photo: "catalog-b3", shelf: "レジ横",
    supplier: "紙もの店", unit: "枚", target: 40, lot: 20, unitPrice: 48,
  },
  {
    id: "paper-bag-large", name: "茶色の紙袋（大）", photo: "catalog-b3", shelf: "レジ横",
    supplier: "紙もの店", unit: "枚", target: 12, lot: 10, unitPrice: 72,
  },
  {
    id: "twine", name: "麻ひも", photo: "catalog-b4", shelf: "レジ横",
    supplier: "包材店", unit: "巻", target: 6, lot: 3, unitPrice: 145,
  },
  {
    id: "envelope", name: "白い封筒（小）", photo: "catalog-b6", shelf: "レジ横",
    supplier: "紙もの店", unit: "枚", target: 15, lot: 10, unitPrice: 62,
  },
  {
    id: "envelope-large", name: "白い封筒（大）", photo: "catalog-b6", shelf: "レジ横",
    supplier: "紙もの店", unit: "枚", target: 10, lot: 10, unitPrice: 85,
  },
  {
    id: "ribbon", name: "ラッピング用のリボン", photo: "catalog-b7", shelf: "レジ横",
    supplier: "包材店", unit: "巻", target: 5, lot: 3, unitPrice: 280,
  },
  {
    id: "wrapping-paper", name: "包装紙", photo: "catalog-b8", shelf: "レジ横",
    supplier: "包材店", unit: "本", target: 10, lot: 5, unitPrice: 260,
  },
];

export const demoStock: Workspace["stock"] = {
  mug: 2,
  tray: 4,
  "coffee-filter": 0,
  "brass-scoop": 1,
  tumbler: 15,
  saucer: 12,
  "wooden-spoon": 0,
  "green-bowl": 6,
  "stoneware-cup": 10,
  "cork-coaster": 6,
  "utensil-stand": 3,
  linen: 8,
  "tea-towel-small": 7,
  "tea-towel-large": 6,
  "olive-pouch": 2,
  "linen-coaster": 0,
  "pencil-case": 14,
  "paper-bag": 20,
  "paper-bag-large": 4,
  twine: 5,
  envelope: 17,
  "envelope-large": 11,
  ribbon: 2,
  "wrapping-paper": 13,
};

export const demoOrders: Order[] = [
  {
    id: "filter-dec", supplier: "コーヒー用品店", createdOn: "2026-12-11",
    lines: [{ productId: "coffee-filter", quantity: 12, unitPrice: 160 }],
  },
  {
    id: "tray-order", supplier: "琺瑯商店", createdOn: "2026-12-10",
    lines: [{ productId: "tray", quantity: 6, unitPrice: 1100 }],
  },
  {
    id: "pouch-jan", supplier: "布小物店", createdOn: "2026-12-08",
    lines: [{ productId: "olive-pouch", quantity: 8, unitPrice: 680 }],
    receivedOn: "2026-12-12",
    invoice: { amount: 5440, dueOn: "2027-01-12" },
  },
  {
    id: "glass-dec", supplier: "ガラス用品店", createdOn: "2026-12-07",
    lines: [{ productId: "tumbler", quantity: 12, unitPrice: 430 }],
    receivedOn: "2026-12-10",
    invoice: { amount: 5160, dueOn: "2026-12-19" },
  },
  {
    id: "wrapping-bill", supplier: "包材店", createdOn: "2026-12-06",
    lines: [{ productId: "wrapping-paper", quantity: 10, unitPrice: 260 }],
    receivedOn: "2026-12-08",
    invoice: { amount: 3050, dueOn: "2026-12-14" },
  },
  {
    id: "bag-restock", supplier: "紙もの店", createdOn: "2026-12-05",
    lines: [{ productId: "paper-bag", quantity: 40, unitPrice: 48 }],
    receipts: [{ id: "bag-delivery-1", receivedOn: "2026-12-09", quantities: { "paper-bag": 20 } }],
    invoice: { amount: 1920, dueOn: "2026-12-15" },
  },
  {
    id: "coaster-dec", supplier: "台所道具店", createdOn: "2026-12-01",
    lines: [
      { productId: "cork-coaster", quantity: 6, unitPrice: 180 },
      { productId: "wooden-spoon", quantity: 6, unitPrice: 210 },
    ],
    receivedOn: "2026-12-04",
    invoice: { amount: 2340, dueOn: "2026-12-10" },
  },
  {
    id: "saucer-nov", supplier: "青窯", createdOn: "2026-11-23",
    lines: [{ productId: "saucer", quantity: 8, unitPrice: 450 }],
    receivedOn: "2026-11-26",
    invoice: { amount: 3600, dueOn: "2026-12-08" },
  },
  {
    id: "linens-nov", supplier: "リネン工房", createdOn: "2026-11-15",
    lines: [{ productId: "linen", quantity: 8, unitPrice: 650 }],
    receivedOn: "2026-11-19",
    invoice: { amount: 5200, dueOn: "2026-11-29" },
  },
  {
    id: "envelopes-nov", supplier: "紙もの店", createdOn: "2026-11-08",
    lines: [{ productId: "envelope", quantity: 20, unitPrice: 62 }],
    receivedOn: "2026-11-12",
    invoice: { amount: 1240, dueOn: "2026-11-22" },
  },
];

export const demoExpenses: FixedExpense[] = [
  { id: "internet", name: "通信費", amount: 4400, day: 25 },
  { id: "rent", name: "店舗の家賃", amount: 55000, day: 27 },
  { id: "register", name: "レジの月額料金", amount: 3300, day: 18, startMonth: "2026-12" },
  { id: "security", name: "店舗の防犯サービス", amount: 4950, day: 20, startMonth: "2026-11" },
  { id: "accounting", name: "会計ソフト", amount: 1980, day: 10, startMonth: "2026-11" },
];

export const demoPaid: Workspace["paid"] = {
  "order:coaster-dec": "2026-12-10",
  "order:linens-nov": "2026-11-27",
  "order:envelopes-nov": "2026-11-22",
  "expense:accounting:2026-11": "2026-11-10",
  "expense:security:2026-11": "2026-11-20",
  "expense:accounting:2026-12": "2026-12-10",
};
