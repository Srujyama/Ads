// Click through Eyeball the way a visitor would, and say what must be true. Run:
//   craft drive design/drive.mjs http://127.0.0.1:3100/
//
// `page` is a Playwright page already on the URL. `check(name, ok)` records one thing that must
// hold. `open(url, { width, height, scale, reducedMotion })` gives another page. A console error
// fails the run. `node design/routes.mjs` checks every page's status and links; this checks that
// the controls do what they say.

const PAGES = [
  "/",
  "/lab",
  "/brands",
  "/retailers",
  "/publishers",
  "/agents",
  "/how-it-works",
  "/developers",
  "/security",
  "/faq",
  "/company",
  "/privacy",
  "/sources",
  "/pricing",
  "/changelog",
  "/audit",
  "/doors",
  "/pilot",
];

const said = (loc) => loc.evaluate((el) => el.textContent.replace(/\s+/g, " ").trim());

export default async function drive({ page, check, url, open }) {
  const base = url.replace(/\/$/, "");

  // The street: the answer first, the street drawn, the two ways on.
  check("the home leads with how many agents chose you", /\d+ of 40 shopping agents chose your shoes/.test(await said(page.locator("h1").first())));
  check("the street is drawn", await page.locator("canvas").first().isVisible());
  await page.keyboard.press("Tab");
  check("the first Tab reaches 'Skip to the page'", (await page.evaluate(() => document.activeElement?.textContent?.trim())) === "Skip to the page");
  await page.getByRole("link", { name: "Run the test yourself" }).click();
  await page.waitForURL(/\/lab$/);
  check("'Run the test yourself' opens the Decision Lab", /\/lab$/.test(page.url()));

  // The Decision Lab: pick another trip and the street shows it.
  const trips = page.locator(".lab-pick");
  check("the lab offers three trips", (await trips.count()) === 3);
  await trips.nth(0).click();
  check("picking a trip marks it", /product page/i.test(await said(page.locator(".lab-pick.is-on"))));
  await trips.nth(2).click();
  check("picking the offer marks it again", /\$20 off/.test(await said(page.locator(".lab-pick.is-on"))));

  // Agent makers: the offer rules judge a sentence as you pick it.
  await page.goto(base + "/agents");
  await page.locator(".ag-line", { hasText: "a plain fact" }).click();
  check("a plain fact can go to review", /It can go to review/.test(await said(page.locator(".ag-verdict"))));
  await page.locator(".ag-line", { hasText: "an instruction" }).click();
  check("an instruction is refused before review", /Refused before review/.test(await said(page.locator(".ag-verdict"))));
  check("the four calls are this door's requests", /POST \/api\/v1\/visit/.test(await said(page.locator(".ag-calls"))));

  // How it works: a signed receipt breaks when one character changes, and mends when put back.
  await page.goto(base + "/how-it-works");
  await page.locator(".slip-yes").waitFor({ timeout: 15000 });
  const slip = page.locator(".slip-input");
  await slip.fill((await slip.inputValue()) + "!");
  check("changing the deal breaks the receipt", await page.locator(".slip-no").isVisible());
  await page.getByRole("button", { name: "Put it back" }).click();
  check("putting it back makes it check out again", await page.locator(".slip-yes").isVisible());

  // The header: every "Start a pilot" lands on the pilot.
  await page.goto(base + "/brands");
  await page.locator(".site-top .site-cta").click();
  await page.waitForURL(/\/pilot/);
  check("the header's 'Start a pilot' opens the pilot", /\/pilot/.test(page.url()));

  // Developers: a real visit goes through the door from this browser, and a receipt breaks.
  await page.goto(base + "/developers");
  const finished = () => page.locator(".dv-step.is-done", { hasText: "Check the store" }).waitFor({ timeout: 20000 });
  await finished();
  check("the visit runs by itself and ends on the store's signature", /checks out against/.test(await said(page.locator(".dv-run-say"))));
  check("a carried visit settles for 25¢", (await said(page.locator(".dv-settle-say"))) === "Settled for 25¢.");
  await page.getByRole("button", { name: "Pay the toll" }).click();
  await finished();
  check("a toll visit settles for the 8¢ toll", (await said(page.locator(".dv-settle-say"))) === "Settled for 8¢.");
  await page.getByRole("button", { name: "Sign nothing" }).click();
  await page.locator(".dev-verdict", { hasText: "Turned away." }).waitFor({ timeout: 20000 });
  check("an unsigned visit is turned away, in words", /carries no signature/.test(await said(page.locator(".dev-verdict"))));
  const receipt = page.locator("#check");
  await receipt.getByText("3 of 3 signatures match.").waitFor({ timeout: 15000 });
  await receipt.getByRole("button", { name: "Change one character" }).click();
  await receipt.getByText("2 of 3 signatures match.").waitFor({ timeout: 5000 });
  check("one changed character breaks a signature, and it says which", /^You changed /.test(await said(receipt.locator(".dv-what"))));
  await receipt.getByRole("button", { name: "Put it back" }).click();
  await receipt.getByText("3 of 3 signatures match.").waitFor({ timeout: 5000 });
  check("put back, the receipt matches again", true);

  // Pilot: thirty days, three steps you can walk with the keyboard, and the request you write.
  await page.goto(base + "/pilot?interest=brand");
  check("the pilot leads with the count from the made-up log", /^Shopping agents read your listing pages \d+ times in one day\./.test(await said(page.locator("h1").first())));
  check("the strip has one cell per day", (await page.locator(".pl-cells > span").count()) === 30);
  await page.getByRole("tab", { name: /shadow door/i }).click();
  check("the shadow door shows what the agents would have paid", /\$\d+\.\d\d/.test(await said(page.locator("[role=tabpanel]").first())));
  await page.keyboard.press("ArrowRight");
  check("ArrowRight moves to the live door", /the live door/i.test(await said(page.locator("[role=tabpanel]").first())));
  check("?interest=brand says you are a brand", await page.getByRole("radio", { name: "A brand" }).isChecked());
  await page.getByRole("button", { name: "Copy this request" }).click();
  check("with no brand named, it asks for the brand", await page.getByText("Name your brand first.").isVisible());
  await page.locator("#pilot-store").fill("Trailmark");
  check("the brand is written into the request", /We are Trailmark\./.test(await said(page.locator("[class*=request]").first())));

  // Doors: 175 real sites, found by name, recounted by kind.
  await page.goto(base + "/doors");
  const doors = page.locator("button[aria-pressed]");
  check("one door per site", (await doors.count()) === 175);
  await page.getByLabel("Find a site").fill("reddit");
  check("typing a name narrows the street to it", (await doors.count()) === 1);
  await page.getByLabel("Find a site").fill("");
  await page.getByRole("radio", { name: /Publishers/ }).check();
  check("picking a kind recounts the headline", /big publishers tell/.test(await said(page.locator("h1").first())));
  await page.getByRole("radio", { name: /^All/ }).check();
  check("All brings every site back", (await doors.count()) === 175);
  // Audit: the made-up day is counted before you add anything, then your own log replaces it.
  await page.goto(base + "/audit");
  const auditHead = page.locator("h1").first();
  check("the audit opens on the made-up day, counted", /^\d+ visits in this log came from an AI agent acting for a person\./.test(await said(auditHead)));
  check("the bench leads with its first step", /Drop your access log here\./.test(await said(page.locator("#au-way-title"))));
  const ua = (name) => `Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ${name}`;
  const hit = (agent, path) => `203.0.113.9 - - [05/Dec/2026:10:00:00 +0000] "GET ${path} HTTP/1.1" 200 1234 "-" "${agent}"`;
  const yourLog = [
    hit(ua("ChatGPT-User/1.0; +https://openai.com/bot"), "/search?q=boots"),
    hit(ua("ChatGPT-User/1.0; +https://openai.com/bot"), "/help/returns"),
    hit(ua("GPTBot/1.2; +https://openai.com/gptbot"), "/p/x"),
    hit("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", "/c/boots"),
  ].join("\n") + "\n";
  await page.locator('input[type="file"]').setInputFiles({ name: "access.log", mimeType: "text/plain", buffer: Buffer.from(yourLog) });
  await page.waitForFunction(() => /in your log/.test(document.querySelector("h1")?.textContent ?? ""), null, { timeout: 20000 });
  check("your own log is counted in your browser", /^2 visits in your log came from an AI agent acting for a person\./.test(await said(auditHead)), await said(auditHead));
  await page.getByRole("button", { name: "Back to the made-up day" }).click();
  check("you can go back to the made-up day", /in this log/.test(await said(auditHead)));

  // Pricing: your toll, floor and slots rerun the same day of 240 visits.
  await page.goto(base + "/pricing");
  check("pricing says what agents brought and what you keep, after 12%", /^Agents brought you \$\d+\.\d\d\. You keep \$\d+\.\d\d\. Eyeball takes 12%, and only when a visit pays\.$/.test(await said(page.locator("h1").first())));
  const marks = () => page.locator(".pr-row .pr-marks i").count();
  check("one mark per visit of the day", (await marks()) === 240);
  const answer = page.locator(".pr-answer");
  const atYourTerms = await said(answer);
  await page.getByRole("slider", { name: "Your toll" }).focus();
  await page.keyboard.press("End");
  check("a higher toll reruns the day", (await said(answer)) !== atYourTerms && (await marks()) === 240);
  await page.getByRole("button", { name: "Put your terms back" }).click();
  check("put back, the day pays as before", (await said(answer)) === atYourTerms);

  // The phone: the menu opens, and no page runs off the side.
  const phone = await open(base + "/", { width: 390, height: 844, scale: 3 });
  await phone.getByRole("button", { name: "Menu" }).click();
  check("the phone menu opens", await phone.locator("#site-nav.is-open").isVisible());
  check("the phone menu has the pilot", await phone.locator("#site-nav .e-btn", { hasText: "Start a pilot" }).isVisible());
  await phone.keyboard.press("Escape");
  const wide = [];
  for (const p of PAGES) {
    await phone.goto(base + p);
    const over = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 1) wide.push(`${p} (${over}px)`);
  }
  check(`no page runs off the side on a phone${wide.length ? `: ${wide.join(", ")}` : ""}`, wide.length === 0);
  await phone.close();

  // Reduced motion: the answer is still there, and so is the street.
  const still = await open(base + "/", { reducedMotion: true });
  check("with reduced motion the home still gives its answer", /chose your shoes/.test(await said(still.locator("h1").first())));
  check("with reduced motion the street is still drawn", await still.locator("canvas").first().isVisible());
  await still.close();
}
