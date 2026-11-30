import { chromium } from "@playwright/test";
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173/");
  await page.waitForSelector("#main-content");
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "30px";
  });
  console.log(
    "LARGE TEXT OVERFLOW",
    JSON.stringify(
      await page.evaluate(() => ({
        viewport: innerWidth,
        width: document.documentElement.scrollWidth,
        elements: [...document.querySelectorAll("body *")]
          .map((el) => ({
            tag: el.tagName,
            class: el.className?.baseVal ?? el.className,
            text: el.textContent?.slice(0, 75),
            left: el.getBoundingClientRect().left,
            right: el.getBoundingClientRect().right,
            width: el.getBoundingClientRect().width,
          }))
          .filter((el) => el.right > innerWidth + 1 && el.left >= 0)
          .slice(0, 35),
      })),
      null,
      2,
    ),
  );
  await page.screenshot({
    path: new URL("../artifacts/large-text-before.png", import.meta.url)
      .pathname,
    fullPage: true,
  });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "";
    window.location.hash = "/data";
  });
  await page
    .getByRole("button", { name: "Erase personal history", exact: true })
    .click();
  const focus = [];
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    focus.push(
      await page.evaluate(() => ({
        tag: document.activeElement?.tagName,
        text: document.activeElement?.textContent?.slice(0, 40),
        inDialog: !!document.activeElement?.closest("dialog"),
      })),
    );
  }
  console.log("DIALOG FOCUS", JSON.stringify(focus, null, 2));
} finally {
  await browser.close();
}
