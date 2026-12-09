import { test, expect } from "@playwright/test";
test("Upload to chart, query examples, navigation, and mobile settings", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  const revenue = page.locator(".kpi").first().locator("strong");
  await expect(revenue).toHaveText("₹41,199");
  await expect(
    page.locator(".trend .recharts-area-curve").first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Upload data", exact: true }).click();
  const header =
    "order_id,order_date,customer_id,product,category,quantity,unit_price\n";
  const row = "BROWSER-1,2026-11-30,U1,Test book,Books,2,₹50025.25\n";
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "browser.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(header + row + row),
    });
  await page.getByText("Upload and preview").click();
  await expect(page.getByRole("cell", { name: "BROWSER-1" })).toHaveCount(2);
  await page.getByText("Open pipeline", { exact: true }).click();
  await page.getByRole("button", { name: "Run pipeline", exact: true }).click();
  await expect(page.getByText("1 / 1 / 0")).toBeVisible();
  await page.getByRole("button", { name: "View processed data" }).click();
  await expect(page.getByRole("cell", { name: "BROWSER-1" })).toHaveCount(1);
  await expect(page.getByRole("cell", {name: "₹50,025.25", exact: true})).toBeVisible();
  await page.getByLabel("Search records").fill("unmatched");
  await expect(page.getByText("No matching records.")).toBeVisible();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await expect(revenue).toHaveText("₹1,41,249.5");
  await page.getByLabel("Reporting period").selectOption("7");
  await page.getByLabel("Trend interval").selectOption("Weekly");
  await page
    .getByRole("button", { name: "SQL workspace", exact: true })
    .click();
  for (const option of await page
    .getByLabel("SQL lesson")
    .locator("option")
    .allTextContents()) {
    await page.getByLabel("SQL lesson").selectOption({ label: option });
    await page.getByRole("button", { name: "Run query" }).click();
    await expect(page.locator("tbody tr").first()).toBeVisible();
  }
  await page
    .getByRole("button", { name: "Sales analytics", exact: true })
    .click();
  await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible();
  await page
    .getByRole("button", { name: "Pipeline history", exact: true })
    .click();
  await expect(page.getByRole("cell", { name: "browser.csv" })).toBeVisible();
  await page.getByRole("button", { name: "Toggle sidebar" }).click();
  await expect(page.locator(".shell")).toHaveClass(/collapsed/);
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Appearance").selectOption("light");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await expect(revenue).toHaveText("₹1,41,249.5");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  expect(errors).toEqual([]);
});
