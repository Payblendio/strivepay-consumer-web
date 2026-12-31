import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {dirname,resolve} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";

// Layout-only fixtures: synthetic identities and intercepted API responses.
// No customer account or provider endpoint is used by this runner.
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE??"C:/Users/obiek/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const vitePath=require.resolve("vite",{paths:[dirname(require.resolve("vitest/package.json"))]});
const {createServer}=await import(pathToFileURL(vitePath).href);
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const output=resolve(process.env.QA_LAYOUT_OUTPUT_DIR??resolve(root,"tmp/customer-layout-qa"));
await mkdir(output,{recursive:true});
const entry=resolve(output,"fixture.jsx"),link=resolve(output,"next-link.jsx");
const fixtureStyles=resolve(output,"fixture-styles.css");
const styles=await Promise.all(["globals.css","components.css","expanded-components.css","asset-control.css","auth-v2.css","access-auth.css","dashboard-shell.css","onboarding-compliance.css"].map(name=>readFile(resolve(root,"src/app",name),"utf8")));
await writeFile(fixtureStyles,styles.join("\n").replace('@import "tailwindcss";',''));
await writeFile(link,'import React from "react";export default function Link({children,href,...props}){return <a href={href} {...props}>{children}</a>;}');
await writeFile(entry,`
import React from "react";import {createRoot} from "react-dom/client";
import "${fixtureStyles.replaceAll("\\","/")}";
import {ReadyRoutes} from "${root.replaceAll("\\","/")}/src/components/ready-routes";
import {WorkspacePicker} from "${root.replaceAll("\\","/")}/src/components/workspace-picker";
const mode=new URL(location.href).searchParams.get("mode");
const context={personalAvailable:true,boundOrganizationId:null,workspaces:[{organizationId:"10000000-0000-4000-8000-000000000001",legalName:"Local Layout Fixture — Alpha Company",role:"OWNER",companyStatus:"ACTIVE"},{organizationId:"10000000-0000-4000-8000-000000000002",legalName:"Local Layout Fixture — A Long Company Name for Wrapping and Workspace Identification",role:"VIEWER",companyStatus:null}]};
document.documentElement.style.setProperty("--font-geist-sans","Arial");document.documentElement.style.setProperty("--font-anton-display","Arial");
createRoot(document.getElementById("root")).render(<><aside role="note" style={{padding:12,background:"#fff3c6",color:"#3b2e00",fontSize:13}}>LOCAL LAYOUT FIXTURE — synthetic content and mock API responses; not a provider workflow test.</aside><main style={{maxWidth:680,margin:"24px auto",padding:20}}><h1>{mode==="workspaces"?"Choose workspace":"Money route readiness"}</h1>{mode==="workspaces"?<WorkspacePicker context={context} email="layout-fixture@local.test" returnTo="/dashboard"/>:<ReadyRoutes/>}</main></>);
`);
const server=await createServer({root,configFile:false,cacheDir:resolve(output,"vite-cache"),logLevel:"error",esbuild:{jsx:"automatic"},css:{postcss:{plugins:[]}},optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-runtime","react/jsx-dev-runtime","@tabler/icons-react","react-circle-flags"]},resolve:{alias:{"@":resolve(root,"src"),"next/link":link}},server:{host:"127.0.0.1",port:18083,strictPort:true},plugins:[{name:"local-fixture",configureServer(app){app.middlewares.use(async(req,res,next)=>{if(!req.url?.startsWith("/__customer_fixture"))return next();res.setHeader("Content-Type","text/html");const path="/"+entry.slice(root.length+1).replaceAll("\\","/");res.end(await app.transformIndexHtml("/__customer_fixture",`<!doctype html><html data-theme="light"><head><meta name="viewport" content="width=device-width,initial-scale=1"/></head><body><div id="root"></div><script type="module" src="${path}"></script></body></html>`));});}}]});
await server.listen();
const browser=await chromium.launch({channel:"msedge",headless:true});
const results=[];
try{
  for(const state of ["not-ready","error","configured","workspaces"]){
    const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:"reduce"});
    const errors=[];page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/api/**",async route=>{
      const pathname=new URL(route.request().url()).pathname;
      let data=[];let status=200;
      if(pathname.endsWith("/preferences")&&state==="error"){data={title:"Fixture routes are temporarily unavailable"};status=503;}
      else if(state==="configured"){
        if(pathname.endsWith("/preferences"))data=[{fiatCurrency:"EUR",token:"USDC",network:"POLYGON",address:"0x1111111111111111111111111111111111111111"}];
        else if(pathname.endsWith("/funding-accounts"))data=[{currency:"EUR",status:"ACTIVE",accountMask:"****1234"}];
        else if(pathname.includes("/bank-accounts"))data=[{currency:"EUR",status:"ACTIVE",accountName:"Local fixture payout",accountMask:"****5678",mainRecipient:true}];
      }
      await route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
    });
    await page.goto(`http://127.0.0.1:18083/__customer_fixture?mode=${state}`,{waitUntil:"domcontentloaded",timeout:120000});
    if(state==="error")await page.getByRole("alert").waitFor();
    else if(state==="not-ready")await page.getByText(/Your money routes are not ready yet/).waitFor();
    else if(state==="configured")await page.getByText("EUR → USDC",{exact:true}).waitFor();
    else await page.getByRole("button",{name:/Local Layout Fixture — Alpha Company/}).waitFor();
    for(const width of [390,430,768,1440,1920]){
      await page.setViewportSize({width,height:width<800?900:1000});
      await page.screenshot({path:resolve(output,`${state}-${width}.png`),fullPage:true,animations:"disabled"});
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
      results.push({state,width,mode:"LAYOUT_ONLY_MOCK_API",overflow,pageErrors:[...errors]});
      assert.equal(overflow,false,`${state} overflows at ${width}px`);assert.deepEqual(errors,[]);
    }
    await page.close();
  }
}finally{await writeFile(resolve(output,"report.json"),JSON.stringify({generatedAt:new Date().toISOString(),results},null,2));await browser.close();await server.close();}
console.log(JSON.stringify({result:"passed",checks:results.length,mode:"LAYOUT_ONLY_MOCK_API",output}));
