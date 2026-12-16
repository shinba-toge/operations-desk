import { expect, test } from "@playwright/test";

test("a partial delivery remains visible until the missing quantity arrives", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "今日の確認" })).toBeVisible();
  const shortcut = page.getByRole("button", { name: "茶色の紙袋（小）の入荷を確認", exact: true });
  await shortcut.click();
  await expect(page.getByRole("article")).toHaveCount(1);
  const order = page.getByRole("article", { name: "山吹紙店の発注", exact: true });
  await expect(order).toContainText("残り20枚");
  await order.getByText("一部の入荷を記録", { exact: true }).click();
  await order.getByLabel("茶色の紙袋（小）の届いた数").fill("8");
  await order.getByRole("button", { name: "届いた分を記録", exact: true }).click();
  await expect(order).toContainText("残り12枚");
  const nav = page.getByRole("navigation", { name: "メインメニュー" });
  await nav.getByRole("button", { name: "支払い", exact: true }).click();
  const bill = page.getByRole("listitem", { name: "茶色の紙袋（小）の仕入れ", exact: true });
  await expect(bill).toContainText("入荷確認待ち");
  await expect(bill.getByRole("button", { name: "支払済みにする" })).toHaveCount(0);
  await nav.getByRole("button", { name: "確認", exact: true }).click();
  await shortcut.click();
  await order.getByRole("button", { name: "残りをすべて入荷", exact: true }).click();
  await expect(order.getByText("入荷済み 12月12日", { exact: true })).toBeVisible();
  await order.getByRole("button", { name: "この支払明細を見る", exact: true }).click();
  await expect(bill.getByRole("heading")).toBeFocused();
  await expect(bill.getByRole("button", { name: "支払済みにする" })).toBeEnabled();
  await page.getByRole("button", { name: "今日の確認へ戻る" }).click();
  await expect(shortcut).toHaveCount(0);
  await expect(page.getByRole("button", { name: "包装紙の請求差額を確認" })).toBeVisible();
});

test("the check card opens exactly the invoice and records why the amount differs", async ({ page }) => {
  await page.goto("/");
  const shortcut = page.getByRole("button", { name: "包装紙の請求差額を確認", exact: true });
  await shortcut.click();
  const invoice = page.getByRole("listitem", { name: "包装紙の仕入れ", exact: true });
  await expect(page.getByRole("listitem", { name: "クリーム色の小皿の仕入れ" })).toHaveCount(0);
  await expect(invoice.getByRole("heading", { name: "包装紙の仕入れ" })).toBeFocused();
  await expect(invoice).toContainText(/2,600/);
  await expect(invoice).toContainText(/3,050/);
  await expect(invoice).toContainText(/450/);
  await expect(invoice.getByLabel("差額の理由")).toBeInViewport();
  await invoice.getByLabel("差額の理由").fill("納品書の梱包費450円を確認");
  await invoice.getByRole("button", { name: "差額を確認済みにする" }).click();
  await expect(invoice.getByText(/差額を確認済み/)).toBeInViewport();
  await expect(invoice.getByRole("button", { name: "支払済みにする" })).toBeEnabled();
  await page.reload();
  await expect(shortcut).toHaveCount(0);
});

test("the catalog has 24 items with working shelf and search filters", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "在庫がない商品を見る" }).click();
  await expect(page.getByLabel("状況", { exact: true })).toHaveValue("absent");
  await expect(page.getByRole("article").first().getByText("在庫なし", { exact: true })).toBeVisible();
  await page.getByLabel("状況", { exact: true }).selectOption("all");
  await expect(page.getByRole("article")).toHaveCount(24);
  await page.getByLabel("棚で絞り込む").selectOption("レジ横");
  await expect(page.getByRole("article")).toHaveCount(7);
  await page.getByRole("searchbox", { name: "商品を探す" }).fill("包装紙");
  await expect(page.getByRole("article", { name: "包装紙", exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
});

test("the overdue shortcut opens the specific payable", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "今月の期限超過" })).toBeVisible();
  await page.getByRole("button", { name: "期限を過ぎた支払いを見る" }).click();
  const invoice = page.getByRole("listitem", { name: "クリーム色の小皿の仕入れ", exact: true });
  await expect(invoice.getByRole("heading")).toBeFocused();
  await expect(invoice).toContainText("期限超過");
  await invoice.getByRole("button", { name: "支払済みにする" }).click();
  await expect(invoice.getByText("支払済み 12月12日", { exact: true })).toBeVisible();
  await invoice.getByRole("button", { name: "支払記録を取り消す" }).click();
  await expect(invoice.getByRole("button", { name: "支払済みにする" })).toBeEnabled();
  await expect(invoice.getByText("期限超過")).toBeVisible();
  await invoice.getByRole("button", { name: "支払済みにする" }).click();
  await page.getByRole("button", { name: "確認", exact: true }).click();
  await expect(page.getByRole("heading", { name: "今月の次の支払い" })).toBeVisible();
});

test("the short mobile view keeps the difference form in reach while the demo guide is enabled", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.getByRole("button", { name: "使い方", exact: true }).click();
  await page.getByRole("button", { name: "青いマグで試す" }).click();
  await expect(page.getByRole("complementary", { name: "初回ガイド" })).toBeVisible();
  await page.getByRole("button", { name: "確認", exact: true }).click();
  await page.getByRole("button", { name: "包装紙の請求差額を確認" }).click();
  await expect(page.getByRole("complementary", { name: "初回ガイド" })).toHaveCount(0);
  await expect(page.getByLabel("差額の理由")).toBeInViewport();
  await expect.poll(async () => {
    const button = await page.getByRole("button", { name: "差額を確認済みにする" }).boundingBox();
    const nav = await page.getByRole("navigation").boundingBox();
    return button !== null && nav !== null && button.y + button.height <= nav.y;
  }).toBe(true);
  await page.getByRole("button", { name: "今日の確認へ戻る" }).click();
  await page.getByRole("button", { name: "在庫", exact: true }).click();
  await expect(page.getByRole("complementary", { name: "初回ガイド" })).toBeVisible();
});

test("the intro links the sample guide to the live receipt and invoice cases", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /棚から、\s*支払いまで。/ })).toBeVisible();
  await page.getByRole("button", { name: "今日の確認へ", exact: true }).click();
  await expect(page.getByRole("heading", { name: "今日の確認", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "使い方", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "試す場面を選ぶ" });
  await picker.getByRole("button", { name: /届いた分だけ記録する/ }).click();
  const bag = page.getByRole("article", { name: "山吹紙店の発注", exact: true });
  await expect(bag.getByRole("heading")).toBeFocused();
  const count = bag.getByLabel("茶色の紙袋（小）の届いた数");
  await expect(count).toBeVisible();
  await count.fill("8");
  await bag.getByRole("button", { name: "届いた分を記録" }).click();
  await expect(bag).toContainText("残り12枚");
  await count.fill("12");
  await bag.getByRole("button", { name: "届いた分を記録" }).click();
  await expect(page.getByRole("complementary", { name: "操作ガイド" })).toContainText("入荷がそろいました");
  await bag.getByRole("button", { name: "この支払明細を見る" }).click();
  await expect(page.getByRole("complementary", { name: "操作ガイド" })).toContainText("支払済みを記録できます");
  await page.getByRole("button", { name: "今日の確認へ戻る" }).click();
  await expect(page.getByRole("heading", { name: "今日の確認", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "使い方", exact: true }).click();
  await expect(picker.getByRole("button", { name: /届いた分だけ記録する/ })).toContainText("確認済み");
  await picker.getByRole("button", { name: /請求額の差を確認/ }).click();
  const invoice = page.getByRole("listitem", { name: "包装紙の仕入れ", exact: true });
  await invoice.getByLabel("差額の理由").fill("梱包費を納品書で確認");
  await invoice.getByRole("button", { name: "差額を確認済みにする" }).click();
  await expect(page.getByRole("complementary", { name: "操作ガイド" })).toContainText("確認が済みました");
});

test("short guided launches reveal the field above the nav and refocus a case when reopened", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const help = page.getByRole("button", { name: "使い方", exact: true });
  const dialog = page.getByRole("dialog");
  const nav = page.getByRole("navigation");
  for (const [scene, title, fieldName] of [
    ["届いた分だけ記録する", "山吹紙店", "茶色の紙袋（小）の届いた数"],
    ["請求額の差を確認", "包装紙の仕入れ", "差額の理由"],
  ]) {
    await help.click();
    await dialog.getByRole("button", { name: new RegExp(scene) }).click();
    const field = page.getByLabel(fieldName, { exact: true });
    await expect.poll(async () => {
      const input = await field.boundingBox();
      const bar = await nav.boundingBox();
      return input !== null && bar !== null && input.y >= 0 && input.y + input.height <= bar.y;
    }).toBe(true);
    if (fieldName === "差額の理由") {
      await expect.poll(async () => {
        const submit = await page.getByRole("button", { name: "差額を確認済みにする" }).boundingBox();
        const bar = await nav.boundingBox();
        return submit !== null && bar !== null && submit.y + submit.height <= bar.y;
      }).toBe(true);
    }
    await field.fill(fieldName === "差額の理由" ? "梱包費" : "8");
    await help.click();
    await dialog.getByRole("button", { name: new RegExp(scene) }).click();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeFocused();
    await expect(field).toHaveValue(fieldName === "差額の理由" ? "梱包費" : "8");
  }
});

test("keyboard focus stays usable when a restocked item is removed from the filter", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "在庫がない商品を見る" }).click();
  const item = page.getByRole("article", { name: "コーヒーフィルター", exact: true });
  await item.getByRole("button", { name: "コーヒーフィルターを1箱増やす" }).press("Enter");
  await expect(item).toHaveCount(0);
  await expect(page.getByLabel("状況", { exact: true })).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "コーヒーフィルターの残数 1箱" })).toHaveCount(1);
  const search = page.getByRole("searchbox", { name: "商品を探す" });
  await search.fill("一致しない商品");
  await page.getByRole("button", { name: "条件をクリア" }).press("Enter");
  await expect(search).toBeFocused();
  await expect(page.getByRole("article")).toHaveCount(24);
});

for (const width of [1280, 390]) test(`the focus ring on an opened record leaves the text below readable at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  for (const name of ["茶色の紙袋（小）の入荷を確認", "包装紙の請求差額を確認"]) {
    await page.goto("/");
    await page.getByRole("button", { name }).click();
    const heading = page.locator("h2:focus");
    await expect(heading).toBeVisible();
    const gap = await heading.evaluate((node) => {
      const style = getComputedStyle(node);
      const range = document.createRange();
      range.selectNodeContents(node.nextElementSibling!);
      const ring = node.getBoundingClientRect().bottom + parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth);
      return range.getBoundingClientRect().top - ring;
    });
    expect(gap).toBeGreaterThanOrEqual(0);
  }
});
