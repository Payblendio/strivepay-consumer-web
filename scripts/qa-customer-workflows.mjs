import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";

// Uses isolated local database fixtures. Never point this runner at staging or production.
// QA_FIXTURES_FILE contains storage-state paths, fixture activity IDs and optional expectations.
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE??"C:/Users/obiek/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
if(!process.env.QA_FIXTURES_FILE)throw new Error("Set QA_FIXTURES_FILE to the isolated local fixture configuration; no credentials are embedded in this script.");
const configPath=resolve(process.env.QA_FIXTURES_FILE);
const config=JSON.parse(await readFile(configPath,"utf8"));
const baseURL=config.baseURL??"http://127.0.0.1:18081";
const browserTimezone=config.browserTimezone??"Africa/Lagos";
assert.ok(["127.0.0.1","localhost","[::1]"].includes(new URL(baseURL).hostname),"UI workflow QA only permits a loopback server");
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const output=resolve(process.env.QA_OUTPUT_DIR??resolve(root,"tmp/customer-workflow-qa"));
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:"msedge",headless:true});
const results=[];
let completed=false;
const widths=[390,430,768,1440,1920];

async function session(name){
  const fixture=config[name];if(!fixture)return null;
  assert.ok(fixture.storageState,`${name}.storageState must reference a local Playwright state file`);
  const context=await browser.newContext({baseURL,storageState:resolve(dirname(configPath),fixture.storageState),timezoneId:browserTimezone,acceptDownloads:true,reducedMotion:"reduce",viewport:{width:1440,height:1000}});
  const page=await context.newPage();
  const errors=[];page.on("pageerror",error=>errors.push(error.message.slice(0,300)));
  return {context,page,fixture,errors};
}
async function capture(state,name,width){
  await state.page.setViewportSize({width,height:width<800?900:1000});
  await state.page.evaluate(()=>document.fonts.ready);
  await state.page.screenshot({path:resolve(output,`${name}-${width}.png`),fullPage:true,animations:"disabled"});
  const overflow=await state.page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
  results.push({case:name,width,mode:"ISOLATED_LOCAL_DATABASE",path:new URL(state.page.url()).pathname,overflow,pageErrors:[...state.errors]});
  assert.equal(overflow,false,`${name} overflows at ${width}px`);
  const rate=state.page.locator(".rate-calculator-rate");
  if(await rate.count()){
    const bounds=await rate.boundingBox();
    if(bounds)assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1,`${name} clips the loaded rate at ${width}px`);
  }
  assert.deepEqual(state.errors,[],`${name} emitted a browser application error`);
}
async function open(state,path){
  await state.page.goto(path,{waitUntil:"domcontentloaded"});
  assert.ok(!new URL(state.page.url()).pathname.startsWith("/login"),"The local fixture session must be authenticated");
}
async function waitForCalculator(state){
  await state.page.waitForFunction(()=>{const status=document.querySelector('.rate-calculator [role="status"]');return status&&!/^(Loading routes|Updating estimate)$/.test(status.textContent??"");},null,{timeout:20000});
}

try{
  const personal=await session("personal");
  if(personal){
    await open(personal,"/dashboard");
    await personal.page.getByRole("heading",{name:"Conversions",exact:true}).waitFor();
    if(personal.fixture.expectedBuyCount!==undefined&&personal.fixture.expectedSellCount!==undefined)await personal.page.getByRole("img",{name:new RegExp(`${personal.fixture.expectedBuyCount} buy and ${personal.fixture.expectedSellCount} sell`)}).waitFor();
    await waitForCalculator(personal);
    assert.equal(await personal.page.getByLabel("Supported digital assets and networks").count(),0,"Redundant asset rail should be absent");
    for(const width of widths)await capture(personal,"overview",width);
    await open(personal,"/dashboard/activity");
    await personal.page.getByRole("button",{name:"Export",exact:true}).waitFor();
    for(const width of widths)await capture(personal,"activity",width);
    await personal.page.getByRole("button",{name:"Export",exact:true}).click();
    await personal.page.getByRole("radio",{name:/CSV spreadsheet/}).check();
    const csvDownload=personal.page.waitForEvent("download");
    await personal.page.getByRole("button",{name:"Export CSV",exact:true}).click();
    const csv=await csvDownload,csvPath=resolve(output,"activity-local-fixtures.csv");await csv.saveAs(csvPath);
    const csvRows=(await readFile(csvPath,"utf8")).replace(/^\uFEFF/,"").split(/\r?\n/).filter(Boolean).map(line=>Array.from(line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g),match=>match[1].replaceAll('""','"')));
    assert.deepEqual(csvRows[0],["Date","Type","Status","Sent / requested","Received","Expected / quoted","Amount basis","Review","Transaction ID"]);
    if(personal.fixture.settledActivityId){const row=csvRows.find(row=>row[8]===personal.fixture.settledActivityId);assert.ok(row,"The full-history export must contain the settled fixture");assert.equal(row[6],"ACTUAL");if(personal.fixture.receivedText)assert.equal(row[4],personal.fixture.receivedText);}
    if(personal.fixture.pendingActivityId){const row=csvRows.find(row=>row[8]===personal.fixture.pendingActivityId);assert.ok(row,"The export must contain the pending fixture");assert.equal(row[4],"—","Pending estimates cannot enter the Received export column");assert.equal(row[6],"ESTIMATED");}
    if(personal.fixture.bankDebitId){const row=csvRows.find(row=>row[8]===personal.fixture.bankDebitId);assert.ok(row,"The export must contain the funding request");assert.equal(row[4],"—");assert.equal(row[5],"—");assert.equal(row[6],"UNKNOWN");}
    results.push({case:"canonical-activity-csv",mode:"ISOLATED_LOCAL_DATABASE",records:csvRows.length-1});

    if(personal.fixture.pendingActivityId){
      await open(personal,`/dashboard/activity/${encodeURIComponent(personal.fixture.pendingActivityId)}`);
      await personal.page.getByText("Expected",{exact:true}).waitFor();
      assert.equal(await personal.page.locator("dt").filter({hasText:/^Received$/}).count(),0,"An unsettled estimate cannot be a receipt");
      for(const width of [390,1440])await capture(personal,"pending-estimate",width);
    }
    if(personal.fixture.settledActivityId){
      await open(personal,`/dashboard/activity/${encodeURIComponent(personal.fixture.settledActivityId)}`);
      await personal.page.locator("dt").filter({hasText:/^Received$/}).waitFor();
      if(personal.fixture.receivedText)await personal.page.getByText(personal.fixture.receivedText,{exact:true}).waitFor();
      const download=personal.page.waitForEvent("download");
      await personal.page.getByRole("button",{name:"Download receipt",exact:true}).click();
      const receipt=await download;const path=resolve(output,"settled-local-fixture-receipt.pdf");await receipt.saveAs(path);
      assert.equal((await readFile(path)).subarray(0,5).toString(),"%PDF-","Receipt must be a real PDF");
      for(const width of [390,1440])await capture(personal,"settled-receipt",width);
    }
    if(personal.fixture.bankDebitId){
      await open(personal,`/dashboard/activity/${encodeURIComponent(personal.fixture.bankDebitId)}`);
      await personal.page.getByText("Bank funding details",{exact:true}).waitFor();
      await personal.page.locator("dt").filter({hasText:/^Requested$/}).waitFor();
      assert.equal(await personal.page.locator("dt").filter({hasText:/^Received$/}).count(),0,"A bank request cannot claim crypto settlement");
      for(const width of [390,1440])await capture(personal,"bank-debit-request",width);
    }
    await personal.context.close();
  }

  const business=await session("business");
  if(business){
    await open(business,"/workspaces?returnTo=%2Fdashboard");
    await business.page.getByRole("button",{name:business.fixture.companyName,exact:false}).waitFor();
    for(const width of widths)await capture(business,"business-workspace-chooser",width);
    await business.page.getByRole("button",{name:business.fixture.companyName,exact:false}).click();
    await business.page.waitForURL("**/dashboard");
    const cookie=(await business.context.cookies()).find(item=>item.name==="sp_business_organization");
    assert.equal(cookie?.value,business.fixture.organizationId,"The selected company must match the displayed workspace");
    await business.page.getByRole("button",{name:`Account menu for ${business.fixture.companyName}`,exact:true}).waitFor();
    await waitForCalculator(business);
    for(const width of [390,1440])await capture(business,"selected-business",width);
    if(business.fixture.foreignOrganizationId){
      const denied=await business.page.request.get("/api/money/activity",{headers:{"X-StrivePay-Account-Scope":"BUSINESS","X-StrivePay-Organization-Id":business.fixture.foreignOrganizationId}});
      assert.equal(denied.status(),403,"The BFF/API must reject a foreign company even with valid personal authentication");
      results.push({case:"foreign-company-request",mode:"ISOLATED_LOCAL_DATABASE",status:denied.status()});
    }
    await open(business,"/onboarding/business");
    assert.equal(new URL(business.page.url()).pathname,"/onboarding/business","A PERSONAL-account invited member must stay in the selected company's setup");
    await business.page.locator(".compliance-workspace").waitFor();
    for(const width of [390,1440])await capture(business,"selected-business-setup",width);
    await open(business,"/onboarding/personal");
    await business.page.getByRole("heading",{name:"Use your personal account",exact:true}).waitFor();
    for(const width of [390,1440])await capture(business,"explicit-personal-setup-entry",width);
    await business.page.getByRole("button",{name:/Personal account/}).click();
    await business.page.locator(".compliance-workspace").waitFor();
    assert.equal((await business.context.cookies()).find(item=>item.name==="sp_account_scope")?.value,"PERSONAL","Personal setup requires an explicit confirmed personal scope");
    await capture(business,"personal-setup-after-selection",390);
    await business.context.close();
  }
  assert.ok(results.length,"At least one local fixture session is required");
  completed=true;
}finally{
  await writeFile(resolve(output,"report.json"),JSON.stringify({result:completed?"passed":"failed",generatedAt:new Date().toISOString(),baseURL,browserTimezone,results},null,2));
  await browser.close();
}
console.log(JSON.stringify({result:"passed",checks:results.length,output}));
