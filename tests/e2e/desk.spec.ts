import { expect, test, type Page } from "@playwright/test";

const nav = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "メインメニュー" }).getByRole("button", { name, exact: true });

test("photo-led stock count persists and changes the amount to order", async ({ page }) => {
  await page.goto("/");
  await nav(page, "在庫").click();
  await expect(page.getByRole("heading", { name: "店内の棚" })).toBeVisible();
  const mug = page.getByRole("article", { name: "青いマグカップ", exact: true });
  await expect(mug.getByText("補充候補 6個")).toBeVisible();
  await mug.getByRole("button", { name: "青いマグカップの残数を入力" }).click();
  const field = mug.getByRole("spinbutton", { name: "青いマグカップの残数" });
  await expect(field).toBeFocused();
  await field.fill("6");
  await field.press("Enter");
  await expect(mug.getByText("補充候補 6個")).not.toBeVisible();
  await expect(mug.getByRole("button", { name: "青いマグカップの残数を入力" })).toBeFocused();
  await page.reload();
  await nav(page, "在庫").click();
  await expect(mug.getByText("6", { exact: true })).toBeVisible();
  await nav(page, "仕入れ").click();
  await expect(page.getByRole("button", { name: "青葉陶器の発注を登録" })).not.toBeVisible();
});

test("guided shelf-to-payment journey preserves the purchase and invoice", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "ガイドで試す" }).click();
  await page.getByRole("button", { name: "青いマグで試す" }).click();
  const guide = page.getByRole("complementary", { name: "初回ガイド" });
  await expect(guide).toContainText("残数");
  await guide.getByRole("button", { name: "補充候補へ" }).click();
  await page.getByRole("button", { name: "青葉陶器の発注を登録" }).click();
  const purchase = page.getByRole("article", { name: "青葉陶器の発注", exact: true }).filter({ hasText: "青いマグカップ" });
  await expect(purchase).toContainText(/4,800/);
  await purchase.getByRole("button", { name: "入荷を記録", exact: true }).click();
  await purchase.getByText("請求書を登録", { exact: true }).click();
  await purchase.getByLabel("請求額（円）").fill("5400");
  await purchase.getByLabel("支払期限").fill("2026-12-18");
  await purchase.getByRole("button", { name: "請求を登録", exact: true }).click();
  await nav(page, "支払い").click();
  const invoice = page.getByRole("listitem", { name: "青いマグカップの仕入れ", exact: true });
  await expect(invoice).toContainText(/5,400/);
  await expect(invoice.getByRole("button", { name: "支払済みにする" })).toHaveCount(0);
  await invoice.getByText("差額を確認", { exact: true }).click();
  await invoice.getByLabel("差額の理由").fill("送料600円を確認");
  await invoice.getByRole("button", { name: "差額を確認済みにする" }).click();
  await invoice.getByRole("button", { name: "支払済みにする" }).click();
  await expect(invoice).toContainText("支払済み");
  await page.reload();
  await nav(page, "支払い").click();
  await expect(invoice).toContainText("支払済み");
});

test("330px keeps shelf controls reachable and the guide can be opened again", async ({ page }) => {
  await page.setViewportSize({ width: 330, height: 640 });
  await page.goto("/");
  const intro = page.getByRole("button", { name: "ガイドで試す" });
  await intro.press("Enter");
  await page.getByRole("dialog").getByRole("button", { name: "閉じる" }).press("Escape");
  await expect(intro).toBeFocused();
  await expect(page.getByRole("button", { name: "青いマグで試す" })).not.toBeVisible();
  await page.getByRole("button", { name: "使い方", exact: true }).click();
  await page.getByRole("button", { name: "青いマグで試す" }).click();
  await expect(page.getByRole("complementary", { name: "初回ガイド" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "店内の棚" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(330);
});

test("receiving a purchase updates the shelf once", async ({ page }) => {
  await page.goto("/");
  await nav(page, "仕入れ").click();
  const trayOrder = page.getByRole("article", { name: "白川商店の発注", exact: true });
  await trayOrder.getByRole("button", { name: "入荷を記録" }).click();
  await expect(trayOrder.getByText("入荷済み 12月12日", { exact: true })).toBeVisible();
  await expect(trayOrder.getByRole("button", { name: "入荷を記録" })).not.toBeVisible();
  await nav(page, "在庫").click();
  const tray = page.getByRole("article", { name: "白いトレー", exact: true });
  await expect(tray.getByText("10", { exact: true })).toBeVisible();
  await expect(tray.getByText(/入荷予定/)).not.toBeVisible();
});

test("adding a fixed cost projects the next month with its own pay state", async ({ page }) => {
  await page.goto("/");
  await nav(page, "支払い").click();
  await page.getByText("固定費を追加", { exact: true }).click();
  await page.getByLabel("費用名").fill(" ");
  await page.getByLabel("金額（円）").fill("2600");
  await page.getByLabel("毎月の支払日").fill("31");
  await page.getByRole("button", { name: "固定費を登録" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("費用名を入力してください");
  await expect(page.getByLabel("費用名")).toBeFocused();
  await page.getByLabel("費用名").fill("棚のレンタル");
  await page.getByRole("button", { name: "固定費を登録" }).click();
  const fixed = page.getByRole("listitem", { name: "棚のレンタル", exact: true });
  await expect(fixed).toContainText(/2,600/);
  await fixed.getByRole("button", { name: "支払済みにする" }).click();
  await expect(fixed).toContainText("支払済み");
  await page.getByText("2026年12月", { exact: true }).click();
  await page.getByLabel("表示する月").fill("2027-02");
  await expect(fixed.locator("time")).toHaveAttribute("datetime", "2027-02-28");
  await expect(fixed.getByRole("button", { name: "支払済みにする" })).toBeVisible();
});

test("reset discards an open count form and returns to the sample", async ({ page }) => {
  await page.goto("/");
  await nav(page, "在庫").click();
  const mug = page.getByRole("article", { name: "青いマグカップ", exact: true });
  await mug.getByRole("button", { name: "青いマグカップの残数を入力" }).click();
  const field = mug.getByRole("spinbutton", { name: "青いマグカップの残数" });
  await field.fill("19");
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "デモデータを初期化" }).click();
  await expect(field).not.toBeVisible();
  await nav(page, "在庫").click();
  await expect(mug.getByText("2", { exact: true })).toBeVisible();
});

test("payment month arrows cross the year and keep the remaining amount current", async ({ page }) => {
  await page.goto("/");
  await nav(page, "支払い").click();
  const months = page.getByRole("group", { name: "月を切り替える" });
  await expect(months.getByText("2026年12月")).toBeVisible();
  const summary = months.locator("summary");
  await summary.click();
  const pick = months.getByLabel("表示する月");
  await expect(pick).toBeVisible();
  await pick.press("Escape");
  await expect(pick).not.toBeVisible();
  await expect(summary).toBeFocused();
  await summary.click();
  await months.getByRole("button", { name: "次の月", exact: true }).click();
  await expect(pick).not.toBeVisible();
  await expect(months.getByText("2027年1月")).toBeVisible();
  await expect(page.getByRole("listitem", { name: "店舗の家賃" })).toBeVisible();
  await months.getByRole("button", { name: "前の月", exact: true }).click();
  await expect(months.getByText("2026年12月")).toBeVisible();
  await months.getByRole("button", { name: "前の月", exact: true }).click();
  await expect(months.getByText("2026年11月")).toBeVisible();
  await months.getByRole("button", { name: "前の月", exact: true }).click();
  await expect(page.getByText("この月の支払予定はありません。")).toBeVisible();
});
