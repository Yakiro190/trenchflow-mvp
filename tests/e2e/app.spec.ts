import { expect, test } from "@playwright/test";

const demoAddress = "So11111111111111111111111111111111111111112";

test("landing loads", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Fast is not enough if you sign blind.")).toBeVisible();
});

test("terminal analyze works", async ({ page }) => {
  await page.goto("/app");
  await page.getByPlaceholder("Paste Solana contract address").fill(demoAddress);
  await page.getByRole("button", { name: "Analyze token" }).click();
  await expect(page.getByText("Caution:")).toBeVisible();
});

test("watchlist add/remove works", async ({ page }) => {
  await page.goto("/app");
  await page.getByRole("button", { name: "Watchlist" }).click();
  await page.getByPlaceholder("Token address").first().fill(demoAddress);
  await page.getByRole("button", { name: /Add/ }).click();
  await expect(page.getByText("TRNCH").first()).toBeVisible();
  await page.locator("tbody tr").first().locator("button").click();
});

test("paper trade create/close works", async ({ page }) => {
  await page.goto("/app");
  await page.getByRole("button", { name: "Paper Mode" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await page.getByPlaceholder("Exit").first().fill("0.0014");
  await page.getByRole("button", { name: "Close" }).first().click();
  await expect(page.getByText("Net PnL")).toBeVisible();
});

test("security decoder sample works", async ({ page }) => {
  await page.goto("/app");
  await page.getByRole("button", { name: "Security Center" }).click();
  await page.getByRole("button", { name: "Decode" }).click();
  await expect(page.getByText("Decode status")).toBeVisible();
});
