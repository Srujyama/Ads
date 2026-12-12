// Click through Eyeball the way a visitor would. Run:
//   craft drive design/drive.mjs http://127.0.0.1:3100/

const PAGES = ["/", "/terms", "/audit", "/doors", "/agents", "/advertisers", "/pricing", "/pilot", "/protocol", "/standoff", "/visits/v005"];

const said = (loc) => loc.evaluate((el) => { const c = el.cloneNode(true); c.querySelectorAll('.odo').forEach((o) => o.replaceWith(o.getAttribute('aria-label') || '')); return c.textContent; });

export default async function drive({ page, check, url, open }) {
  const base = url.replace(/\/$/, "");

  // Today: the answer, the street, the toll
  check("the headline says how many paid their way", /paid their way/.test(await said(page.locator("h1").first())));
  check("the street is drawn", await page.locator("canvas").first().isVisible());
  await page.waitForTimeout(4000);
  const clockA = await page.locator("[class*=clock]").first().textContent();
  await page.waitForTimeout(3500);
  check("agents keep arriving (the clock moves)", (await page.locator("[class*=clock]").first().textContent()) !== clockA);
  await page.getByRole("button", { name: "Pause" }).click();
  check("Pause becomes Play", await page.getByRole("button", { name: "Play" }).isVisible());
  await page.getByRole("button", { name: "Play" }).click();
  const before = await said(page.locator("h1").first());
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Raise the toll" }).click();
  await page.waitForTimeout(1500);
  check("raising the toll changes who pays", (await said(page.locator("h1").first())) !== before);
  check("the agents' reaction is said", /Quill/.test(await page.locator("main").textContent()));
  check("the day shows 240 tickets", (await page.locator(".tally a").count()) === 240);
  await page.locator(".tally a").nth(4).click();
  await page.waitForURL(/\/visits\/v005/);
  check("a ticket opens its receipt", /signed/i.test(await said(page.locator("h1").first())));

  // Terms: a control changes the answer
  await page.goto(base + "/terms");
  const h1 = await said(page.locator("h1").first());
  const slider = page.locator('input[type="range"]').first();
  await slider.focus();
  for (let i = 0; i < 30; i++) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(200);
  check("moving the toll changes the headline", (await said(page.locator("h1").first())) !== h1);

  // Agents: the live console reaches the store and settles
  await page.goto(base + "/agents");
  await page.getByRole("button", { name: /send the visit/i }).click();
  const settle = page.getByRole("button", { name: /sign and settle/i });
  await settle.waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
  check("the store answers the visit", await settle.isVisible());
  if (await settle.isVisible()) {
    await settle.click();
    await page.getByText(/checks out in your browser/i).last().waitFor({ timeout: 10000 }).catch(() => {});
    check("the settlement is signed by the store", /checks out|store signed|verified/i.test(await page.locator("main").textContent()));
  }

  // Your logs: the count is on the page, your prices write the sentences, a real file is read in the browser
  await page.goto(base + "/audit");
  const logsHead = await said(page.locator("h1").first());
  check("the logs page leads with the count of agent visits", /^\d[\d,]* visits? in this log came from an AI agent acting for a person/.test(logsHead));
  check("it draws tickets for those visits", (await page.locator("[class*=tickets] svg").count()) > 0);
  check("the earnings sentence waits for your number", !/would have earned you/.test(await said(page.locator("main"))));
  await page.getByLabel(/earn per 1,000/).fill("12");
  await page.waitForTimeout(200);
  check("typing your rate writes what the visits skipped", /would have earned you \$\d/.test(await said(page.locator("main"))));
  await page.locator("input[type=file]").setInputFiles({
    name: "two-lines.log",
    mimeType: "text/plain",
    buffer: Buffer.from([
      '203.0.113.9 - - [05/Dec/2026:10:00:00 +0000] "GET /search?q=tent HTTP/1.1" 200 512 "-" "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ChatGPT-User/1.0; +https://openai.com/bot)"',
      '203.0.113.7 - - [05/Dec/2026:10:00:05 +0000] "GET / HTTP/1.1" 200 512 "-" "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"',
    ].join("\n")),
  });
  await page.getByText(/two-lines\.log/).first().waitFor({ timeout: 10000 }).catch(() => {});
  check("your own file is read in the browser and recounted", /^1 visit in this log came from an AI agent/.test(await said(page.locator("h1").first())));

  // Doors: one door per site, a name finds its door, a kind recounts the answer
  await page.goto(base + "/doors");
  const doorsHead = async () => (await page.locator("h1").first().textContent()).replace(/\s+/g, " ").trim();
  const all = await doorsHead();
  check("the doors page leads with how many shut a person's agent out", /^\d+ of \d+ big sites tell/.test(all));
  check("one door per site", (await page.locator("button[aria-pressed]").count()) === 175);
  await page.getByLabel("Find a site").fill("reddit");
  await page.waitForTimeout(300);
  check("typing a name narrows the street to it", (await page.locator("button[aria-pressed]").count()) === 1);
  check("and reads its door out, with a link to the file", (await page.locator("aside a").first().getAttribute("href")) === "https://www.reddit.com/robots.txt");
  await page.getByLabel("Find a site").fill("");
  await page.getByRole("radio", { name: /Publishers/ }).click();
  await page.waitForTimeout(300);
  check("picking a kind recounts the headline", (await doorsHead()) !== all && /big publishers tell/.test(await doorsHead()));

  // Pilot: the 30 days, a step opens, the request writes itself
  await page.goto(base + "/pilot");
  check("the pilot has one cell for each of the 30 days", (await page.locator("[class*=cells] > span").count()) === 30);
  await page.getByRole("tab", { name: /shadow door/i }).click();
  check("a step shows what it would have said", /would have paid their way/.test(await page.getByRole("tabpanel").textContent()));
  await page.getByRole("button", { name: "Copy this request" }).click();
  check("with no store named, it asks for the store first", await page.getByText("Name your store first.").isVisible());
  await page.locator("#pilot-store").fill("Northgate Outfitters");
  check("the store is written into the request", /We are Northgate Outfitters\./.test(await page.locator("[class*=request]").first().textContent()));

  // Why now: the dated record, with the court's day in it
  await page.goto(base + "/standoff");
  check("the record includes the appeal that opened a door", /appeals court overturned/.test(await page.locator("main").textContent()));

  // The bar: ten links fit on one line at a small laptop width
  const laptop = await open(base + "/", { width: 1000, height: 800 });
  check("the ten links fit the bar at 1000 wide", await laptop.evaluate(() => {
    const nav = document.querySelector("#nav"); const last = nav?.lastElementChild?.getBoundingClientRect(); const first = nav?.firstElementChild?.getBoundingClientRect(); const brand = document.querySelector(".brand")?.getBoundingClientRect();
    return Boolean(last && first && brand) && last.right <= innerWidth && first.left >= brand.right + 8 && Math.abs(first.top - last.top) < 2;
  }));
  await laptop.close();

  // Every page: a headline, nothing off the side on a phone
  for (const p of PAGES) {
    const phone = await open(base + p, { width: 390, height: 844, scale: 2 });
    check(`${p} has a headline on a phone`, await phone.locator("h1").first().isVisible());
    check(`${p} fits a phone`, await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await phone.close();
  }

  // Reduced motion: the street holds still and steps on request
  const still = await open(base + "/", { reducedMotion: true });
  await still.waitForTimeout(800);
  const c0 = await still.locator("[class*=clock]").first().textContent();
  await still.getByRole("button", { name: "Next visit" }).click();
  await still.waitForTimeout(400);
  check("with reduced motion, Next visit steps the street", (await still.locator("[class*=clock]").first().textContent()) !== c0);
  await still.close();
}
