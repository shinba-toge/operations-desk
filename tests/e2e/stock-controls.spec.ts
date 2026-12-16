import { expect, test, type Page } from "@playwright/test";

function controls(page: Page) {
  const product = page.getByRole("article", { name: "青いマグカップ", exact: true });
  return {
    product,
    fewer: product.getByRole("button", { name: "青いマグカップを1個減らす", exact: true }),
    more: product.getByRole("button", { name: "青いマグカップを1個増やす", exact: true }),
    count: product.getByRole("button", { name: "青いマグカップの残数を入力", exact: true }),
  };
}

test("fast quantity changes update replenishment and survive a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "メインメニュー" }).getByRole("button", { name: "在庫", exact: true }).click();
  const { product, more, count } = controls(page);
  await expect(product.getByText("補充候補 6個")).toBeVisible();
  await more.evaluate(button => {
    for (let tap = 0; tap < 4; tap++) (button as HTMLButtonElement).click();
  });
  await expect(count).toContainText(/6\s*個/);
  await expect(product.getByText("補充候補 6個")).not.toBeVisible();
  await page.reload();
  await page.getByRole("navigation", { name: "メインメニュー" }).getByRole("button", { name: "在庫", exact: true }).click();
  await expect(count).toContainText(/6\s*個/);
});

test("keyboard adjustment keeps focus when stock reaches zero", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "メインメニュー" }).getByRole("button", { name: "在庫", exact: true }).click();
  const { fewer, more, count } = controls(page);
  await fewer.focus();
  await fewer.press("Enter");
  await expect(count).toContainText(/1\s*個/);
  await fewer.press("Enter");
  await expect(count).toContainText(/0\s*個/);
  await expect(fewer).toBeDisabled();
  await expect(fewer).toBeFocused();
  await fewer.press("Enter");
  await expect(count).toContainText(/0\s*個/);
  await more.click();
  await expect(count).toContainText(/1\s*個/);
  await expect(fewer).toBeEnabled();
});

test("direct entry still supports large changes and the plus button respects the limit", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "メインメニュー" }).getByRole("button", { name: "在庫", exact: true }).click();
  const { product, more, count } = controls(page);
  await count.click();
  const input = product.getByRole("spinbutton", { name: "青いマグカップの残数" });
  await expect(input).toBeFocused();
  await input.fill("9999");
  await input.press("Enter");
  await expect(count).toContainText(/9,?999\s*個/);
  await expect(count).toBeFocused();
  await expect(more).toBeDisabled();
  await more.press("Enter");
  await expect(count).toContainText(/9,?999\s*個/);
});
