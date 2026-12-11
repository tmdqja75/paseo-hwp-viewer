// Run by tests/viewer.e2e.mjs after the zoom and navigation checks.
export async function checkLifecycle(page, assert) {
  const entry = page.getByLabel("Page number", { exact: true });
  const show = (path, status = "ready", platform = "web") =>
    page.evaluate(args => window.showFile(...args), [path, status, platform]);
  const renders = () => page.evaluate(() => window.renderCalls);
  const initialCalls = await renders();

  await show("doc.hwpx", "loading");
  await page.getByTestId("loading").waitFor();
  assert.equal(await entry.count(), 0);
  assert.equal(await renders(), initialCalls);

  await show("doc.hwpx");
  await entry.waitFor();
  assert.equal(await entry.inputValue(), "1");
  assert.equal(await renders(), initialCalls + 1);
  await page.getByLabel("Next page", { exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Page number"]').value === "2");
  assert.equal(await renders(), initialCalls + 1);

  await show("doc.hwpx", "error");
  await page.getByText("Fixture read failed", { exact: true }).waitFor();
  assert.equal(await entry.count(), 0);

  await show("bad.hwp");
  await page.getByText("Fixture render failed", { exact: true }).waitFor();
  assert.equal(await entry.count(), 0);

  const beforeNative = await renders();
  await show("doc.hwp", "ready", "ios");
  await page.getByText("HWP preview is available on desktop and web only.").waitFor();
  assert.equal(await renders(), beforeNative);

  await show("doc.hwp");
  await entry.waitFor();
  assert.equal(await entry.inputValue(), "1");
  await page.evaluate(() => window.unmountReader());
  await entry.waitFor({ state: "detached" });
}
