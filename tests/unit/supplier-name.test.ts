import { describe, expect, it } from "vitest";
import { initialWorkspace, parseWorkspace, products } from "../../src/domain/operations";
import { supplierName } from "../../src/domain/supplier-name";

describe("仕入先の表示名", () => {
  it("サンプルの仕入先を読みやすい名前で表示する", () => {
    expect(["mug", "tray", "linen", "olive-pouch"].map(id => supplierName(products.find(product => product.id === id)!.supplier))).toEqual([
      "青葉陶器",
      "白川商店",
      "ひよりリネン",
      "こまち工房",
    ]);
  });

  it("対応表にない仕入先名をそのまま表示する", () => {
    expect(supplierName("山田商店")).toBe("山田商店");
    expect(supplierName("constructor")).toBe("constructor");
  });

  it("保存済みの注文は従来の仕入先名で読み込み、表示だけを変える", () => {
    const raw = JSON.stringify(initialWorkspace);
    const restored = parseWorkspace(raw);
    const trayOrder = restored?.orders.find(order => order.id === "tray-order");
    expect(trayOrder?.supplier).toBe("琺瑯商店");
    expect(supplierName(trayOrder!.supplier)).toBe("白川商店");
    expect(JSON.stringify(restored)).toBe(raw);
  });
});
