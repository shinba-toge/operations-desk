import { expect, test, type Page } from "@playwright/test";

const view = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "メインメニュー" }).getByRole("button", { name, exact: true });

test("a paid purchase can be corrected next time without leaving the shelf and invoice inconsistent", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "茶色の紙袋（小）の入荷を確認" }).click();
  const paperBag = page.getByRole("article", { name: "山吹紙店の発注", exact: true });
  await paperBag.getByRole("button", { name: "残りをすべて入荷" }).click();
  await paperBag.getByRole("button", { name: "この支払明細を見る" }).click();
  const invoice = page.getByRole("listitem", { name: "茶色の紙袋（小）の仕入れ", exact: true });
  await invoice.getByRole("button", { name: "支払済みにする" }).click();
  await page.reload();
  await view(page, "支払い").click();
  await invoice.getByText("支払記録を訂正", { exact: true }).click();
  await invoice.getByRole("button", { name: "支払記録を取り消す" }).click();
  await expect(invoice.getByRole("button", { name: "支払済みにする" })).toBeEnabled();
  await view(page, "仕入れ").click();
  await paperBag.getByText("入荷の記録（2回）", { exact: true }).click();
  const lastDelivery = paperBag.getByRole("listitem").filter({ has: page.locator('time[datetime="2026-12-12"]') });
  await lastDelivery.getByText("この入荷を訂正", { exact: true }).click();
  await lastDelivery.getByRole("spinbutton", { name: "茶色の紙袋（小）の入荷数" }).fill("8");
  await lastDelivery.getByRole("button", { name: "入荷数の訂正を保存" }).click();
  await expect(paperBag).toContainText("残り12枚");
  await view(page, "支払い").click();
  await expect(invoice).toContainText("入荷確認待ち");
  await expect(invoice.getByRole("button", { name: "支払済みにする" })).toHaveCount(0);
  await page.reload();
  await view(page, "在庫").click();
  await expect(page.getByRole("article", { name: "茶色の紙袋（小）", exact: true }).getByRole("status")).toContainText("28枚");
});

test("a previously recorded fixed expense can be corrected from the monthly statement", async ({ page }) => {
  await page.goto("/");
  await view(page, "支払い").click();
  const expense = page.getByRole("listitem", { name: "会計ソフト", exact: true });
  await expect(expense).toContainText("支払済み");
  await expense.getByText("支払記録を訂正", { exact: true }).click();
  await expense.getByRole("button", { name: "支払記録を取り消す" }).click();
  await expect(expense.getByRole("button", { name: "支払済みにする" })).toBeEnabled();
  await page.reload();
  await view(page, "支払い").click();
  await expect(expense.getByRole("button", { name: "支払済みにする" })).toBeEnabled();
});

test("an unsafe receipt correction stays in the current form so the count can be fixed", async ({ page }) => {
  await page.goto("/");
  await view(page, "仕入れ").click();
  const order = page.getByRole("article", { name: "白川商店の発注", exact: true });
  await order.getByRole("button", { name: "入荷を記録", exact: true }).click();
  await view(page, "在庫").click();
  const tray = page.getByRole("article", { name: "白いトレー", exact: true });
  await tray.getByRole("button", { name: "白いトレーの残数を入力" }).click();
  await tray.getByRole("spinbutton", { name: "白いトレーの残数" }).fill("2");
  await tray.getByRole("button", { name: "記録", exact: true }).click();
  await view(page, "仕入れ").click();
  await order.getByText("入荷の記録（1回）", { exact: true }).click();
  await order.getByText("この入荷を訂正", { exact: true }).click();
  const quantity = order.getByRole("spinbutton", { name: "白いトレーの入荷数" });
  await quantity.fill("3");
  await order.getByRole("button", { name: "入荷数の訂正を保存" }).click();
  const warning = order.getByRole("alert");
  await expect(warning).toContainText("訂正後の在庫");
  await expect(warning).toBeFocused();
  await expect(quantity).toHaveValue("3");
  await quantity.fill("4");
  await order.getByRole("button", { name: "入荷数の訂正を保存" }).click();
  await expect(order).toContainText("残り2個");
  await view(page, "在庫").click();
  await expect(tray.getByRole("status")).toContainText("残数 0個");
});
