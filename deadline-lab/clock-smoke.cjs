// Optional DOM-only check with a local Playwright installation and a clean offline context.
const {chromium} = require("playwright");
const {pathToFileURL} = require("node:url");
const {resolve} = require("node:path");
const assert = require("node:assert/strict");
const base = pathToFileURL(resolve(__dirname)).href + "/";
const allowed = ["clock.html","clock.css","clock-data.js","clock.js","index.html","style.css","report.js","view.js"].map(p=>base+p);

async function run(browser,width) {
  const page = await browser.newPage({
    offline:true,reducedMotion:"reduce",viewport:{width,height:860}
  });
  page.setDefaultTimeout(3000);
  const errors = [];
  page.on("pageerror", e=>errors.push(e.name));
  page.on("console", m=>{if(m.type()==="error")errors.push("console");});
  await page.route("**/*",route=>{
    if(allowed.includes(route.request().url()))return route.continue();
    errors.push("outside exercise");
    return route.abort();
  });
  async function fits(){
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
      [...document.querySelectorAll("#steps button, #choices button, .trial code, #stamp, #answers li")]
        .every(el=>el.scrollWidth<=el.clientWidth+1)), "layout overflow");
  }
  const press=async selector=>page.locator(selector).press("Enter");
  await page.goto(base+"index.html");
  await fits();
  await press(".clock-link");
  await page.waitForURL(base+"clock.html");
  const counts=[0,2,1,1,1,2,0,1];
  for(let i=0;i<counts.length;i++){
    assert.ok(await page.locator("#check").isDisabled());
    assert.ok(await page.locator("#proof").isHidden());
    assert.equal(await page.locator("#attempts").textContent(),"");
    await press("#choice"+((counts[i]+1)%3));
    if(i%2)await press("#choice"+counts[i]);
    assert.ok(await page.locator("#proof").isHidden());
    await fits();
    await press("#check");
    assert.equal(await page.locator(":focus").getAttribute("id"),"result");
    assert.ok((await page.locator("#result").textContent()).includes(counts[i]+" 个"));
    assert.equal((await page.locator("#decision").textContent()).includes("未知"),counts[i]!==1);
    await fits();
    await press("#advance");
  }
  assert.equal(await page.locator("#answers li").count(),8);
  await fits();
  await press("#retry");
  assert.ok(await page.locator("#recap").isHidden());
  await press("#reset");
  assert.ok(await page.locator("#proof").isHidden());
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,"PASS · local DOM only, 8 questions, keyboard and width");
}

(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true,
    args:["--disable-background-networking","--disable-sync","--disable-component-update","--no-first-run"]});
  try {
    for (const width of [1280,768,741,740,390,320]) await run(browser,width);
  } finally {await browser.close();}
})().catch(e=>{
  console.error(e.name,e.message.split("\n")[0].replace(/(file:|\/).*$/,"[local]"),
                e.stack.match(/clock-smoke\.cjs:\d+/)?.[0]||"browser launch");
  process.exitCode=1;
});
