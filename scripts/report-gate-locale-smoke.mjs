#!/usr/bin/env node
// Actual offline HTML comparison UI: translated labels + original CLI codes.
// Uses the same optional pinned local Playwright setup as report-i18n-smoke.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { HTML_LOCALES, htmlText } from "../src/html-locale.js";

const repo=path.dirname(fileURLToPath(new URL("../package.json",import.meta.url)));
if(!process.env.DEVKIT_PLAYWRIGHT_DIR)throw new Error("Set DEVKIT_PLAYWRIGHT_DIR to a temporary pinned Playwright installation.");
const require=createRequire(path.join(path.resolve(process.env.DEVKIT_PLAYWRIGHT_DIR),"package.json"));
const {chromium}=require("playwright");
const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-gate-locale-browser-"));
const project=path.join(root,"project"),before=path.join(root,"before.json"),after=path.join(root,"after.json"),partial=path.join(root,"partial.json"),config=path.join(root,"budget.json");
let browser,remote=0,pages=0,keyboard=0,printed=0;
const run=(expected,...args)=>{
  const result=spawnSync(process.execPath,[path.join(repo,"src/review-cli.js"),...args],{encoding:"utf8",timeout:10000});
  assert.ifError(result.error);assert.equal(result.status,expected,result.stderr||result.stdout);return result.stdout;
};
try{
  fs.mkdirSync(project);fs.writeFileSync(config,JSON.stringify({maxFileBytes:1024}));
  fs.writeFileSync(path.join(project,"README.md"),"# Garden notes\nThis project keeps a small log of plants and garden tasks throughout the year.\n## Installation\nDownload the notes, open them in any plain text editor, and keep them offline.\n## Usage\nWrite the date and describe what changed near the path.\n## License\nSee the license file for reuse terms.\n");
  run(0,"snapshot",project,"--config",config,"--output",before);
  fs.writeFileSync(path.join(project,"README.md"),"# Garden notes\n## Installation\n## Usage\n## License\n");
  run(0,"snapshot",project,"--config",config,"--output",after);
  fs.writeFileSync(path.join(project,"notes.md"),"Ordinary garden notes.\n".repeat(100));
  run(4,"snapshot",project,"--config",config,"--output",partial);
  const finding=JSON.parse(run(1,"compare",before,after,"--fail-on","low","--format","json")).introduced[0];
  assert.equal(finding.location.file,"README.md");
  const reports=[];
  for(const locale of HTML_LOCALES)for(const [name,file,code,exit] of [["pass",after,"high",0],["fail",after,"low",1],["disabled",after,"none",0],["incomplete",partial,"none",4]]){
    const html=run(exit,"compare",before,file,"--fail-on",code,"--format","html","--locale",locale);
    const target=path.join(root,locale+"-"+name+".html");fs.writeFileSync(target,html,{flag:"wx"});reports.push({locale,name,code,exit,target});
  }
  browser=await chromium.launch({headless:true});
  for(const [width,size] of [[320,16],[390,16],[320,32]]){
    const context=await browser.newContext({viewport:{width,height:800},offline:true,serviceWorkers:"block"});
    await context.route(/^https?:/i,r=>{remote++;return r.abort();});
    try{
      for(const {locale,name,code,exit,target} of reports){
        const page=await context.newPage();
        try{
          const cdp=await context.newCDPSession(page);await cdp.send("Page.setFontSizes",{fontSizes:{standard:size,fixed:Math.round(size*.75)}});
          await page.goto(pathToFileURL(target).href,{waitUntil:"load",timeout:10000});
          const label=locale==="en"?code:htmlText(locale,code)+" ("+code+")";
          const status=page.locator("main > p.status").first(), summary=page.locator("main > p.status + p").first();
          const expectedSummary=htmlText(locale,"Exit {exit} · threshold {threshold}",{exit,threshold:label});
          let decision;
          if(name==="incomplete")decision=htmlText(locale,"Comparison is provisional. Missing findings are unobserved, never confirmed resolved.");
          else if(name==="disabled"&&locale!=="en")decision=htmlText(locale,"Finding threshold is disabled ({threshold}). Existing debt remains visible. Completeness and compatibility still apply.",{threshold:code});
          else decision=htmlText(locale,name==="fail"?"Introduced or worsened findings meet the {threshold} threshold.":"No introduced or worsened findings meet the {threshold} threshold. Existing debt remains visible.",{threshold:label});
          assert.equal(await summary.textContent(),expectedSummary);
          assert.equal(await status.textContent(),decision);
          assert.ok(await status.isVisible());assert.ok(await summary.isVisible());
          assert.ok((await page.locator("main p").allTextContents()).includes(finding.message));
          assert.equal(await page.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)),size);
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.body.scrollWidth<=innerWidth+1),locale+" "+name+" fits "+width+"px with "+size+"px text");
          const nav=page.getByRole("navigation",{name:htmlText(locale,"Report contents"),exact:true});
          const coverage=nav.locator('a[href="#report-coverage"]');await coverage.focus();await page.keyboard.press("Enter");await page.waitForFunction(()=>location.hash==="#report-coverage");
          assert.equal(await page.locator(":focus").getAttribute("id"),"report-coverage");
          const back=page.locator('.report-return[href="#report-contents"]').first();await back.focus();await page.keyboard.press("Enter");await page.waitForFunction(()=>location.hash==="#report-contents");
          assert.equal(await page.locator(":focus").getAttribute("id"),"report-contents");keyboard++;
          if(width===390){await page.emulateMedia({media:"print"});assert.equal(await summary.textContent(),expectedSummary);assert.equal(await status.textContent(),decision);assert.ok(await status.isVisible());printed++;}
          pages++;
        }finally{await page.close();}
      }
    }finally{await context.close();}
  }
  assert.equal(remote,0);
  console.log(JSON.stringify({status:"passed",locales:HTML_LOCALES,pages,keyboard,printed,remote,chromium:browser.version(),coverage:"real offline HTML CLI reports; complete pass/fail, disabled threshold, incomplete with none; 320/390 CSS px and 200% browser text"}));
}finally{if(browser)await browser.close();fs.rmSync(root,{recursive:true,force:true});}
