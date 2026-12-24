#!/usr/bin/env node
// Offline accessibility regression: an enlarged translated section heading
// must not hide the early return link before a long list of ordinary evidence.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { healthyProject } from "./fixtures/review-corpus.mjs";
import { HTML_LOCALES, htmlText } from "../src/html-locale.js";

const repo=path.dirname(fileURLToPath(new URL("../package.json",import.meta.url)));
if(!process.env.DEVKIT_PLAYWRIGHT_DIR)throw new Error("Set DEVKIT_PLAYWRIGHT_DIR to a temporary pinned Playwright installation.");
const require=createRequire(path.join(path.resolve(process.env.DEVKIT_PLAYWRIGHT_DIR),"package.json"));
const {chromium}=require("playwright");
const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-long-heading-"));
let browser,remote=0,pages=0,keyboard=0,printPages=0;
const project=path.join(root,"project"),before=path.join(root,"before.json"),after=path.join(root,"after.json"),config=path.join(root,"budget.json");
function run(status,...args){
  const result=spawnSync(process.execPath,[path.join(repo,"src/review-cli.js"),...args],{encoding:"utf8",timeout:10000});
  assert.ifError(result.error);assert.equal(result.status,status,result.stderr||result.stdout);return result.stdout;
}
try{
  fs.mkdirSync(project);fs.writeFileSync(path.join(project,"README.md"),"# Ordinary workshop notes\n");
  fs.writeFileSync(config,JSON.stringify({maxFileBytes:2048}));
  run(0,"snapshot",project,"--config",config,"--output",before);
  healthyProject(project);
  fs.writeFileSync(path.join(project,"notes.md"),"Ordinary workshop notes.\n".repeat(150));
  run(4,"snapshot",project,"--config",config,"--output",after);
  const baseline=JSON.parse(run(4,"compare",before,after,"--format","json"));
  assert.ok(baseline.counts.unobserved>=10,"a real ordinary long section must exercise the early return");
  const files=HTML_LOCALES.map(locale=>{
    const file=path.join(root,locale+".html");
    fs.writeFileSync(file,run(4,"compare",before,after,"--format","html","--locale",locale),{flag:"wx"});
    return {locale,file};
  });
  browser=await chromium.launch({headless:true});
  for(const [width,height,size] of [[320,480,32],[390,480,32],[320,680,32],[320,480,16]]){
    const context=await browser.newContext({viewport:{width,height},offline:true,serviceWorkers:"block"});
    await context.route(/^https?:/i,r=>{remote++;return r.abort();});
    try{
      for(const {file,locale} of files){
        const page=await context.newPage();
        try{
          const cdp=await context.newCDPSession(page);await cdp.send("Page.setFontSizes",{fontSizes:{standard:size,fixed:Math.round(size*.75)}});
          await page.goto(pathToFileURL(file).href,{waitUntil:"load",timeout:10000});
          const name=locale+" at "+width+"x"+height+"/"+size;
          const nav=page.locator('nav a[href="#report-unobserved"]');await nav.focus();await page.keyboard.press("Enter");
          await page.waitForFunction(()=>location.hash==="#report-unobserved");
          const heading=page.getByRole("heading",{level:2,name:htmlText(locale,"Unobserved — resolution unconfirmed"),exact:true});
          assert.equal(await heading.getAttribute("id"),"report-unobserved");
          assert.equal(await page.locator(":focus").getAttribute("id"),"report-unobserved");
          const early=page.locator("#report-unobserved + .report-return-early"),end=page.locator("#report-unobserved + .report-return-early + ul + .report-return");
          assert.equal(await early.innerText(),htmlText(locale,"Back to contents"));
          const metrics=await heading.evaluate(el=>({font:parseFloat(getComputedStyle(el).fontSize),root:parseFloat(getComputedStyle(document.documentElement).fontSize),top:el.getBoundingClientRect().top,outline:getComputedStyle(el).outlineStyle,width:document.documentElement.scrollWidth}));
          const bounds=await early.boundingBox();
          assert.equal(metrics.root,size,name+" honors the browser's chosen text size");
          assert.ok(metrics.font>size,name+" retains a clear visible heading hierarchy");
          assert.equal(metrics.outline,"solid",name+" has visible keyboard focus");
          if(size===32)assert.ok(metrics.top>=5,name+" leaves room for the focus outline");
          assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=height,name+" shows the entire early return without scrolling the long evidence list");
          assert.equal(metrics.width,width);
          assert.equal(await page.locator("#report-unobserved + .report-return-early + ul > li").count(),baseline.counts.unobserved);
          assert.ok((await end.boundingBox()).y>height,name+" original end return is below the viewport");
          await page.keyboard.press("Tab");assert.ok(await early.evaluate(el=>el===document.activeElement&&el.matches(":focus-visible")));
          await page.keyboard.press("Enter");await page.waitForFunction(()=>location.hash==="#report-contents");
          assert.equal(await page.locator(":focus").getAttribute("id"),"report-contents");keyboard++;
          if(width===320&&height===480&&size===16){
            await page.emulateMedia({media:"print"});assert.equal(await early.isVisible(),false);
            assert.ok(await heading.isVisible());printPages++;
          }
          pages++;
        }finally{await page.close();}
      }
    }finally{await context.close();}
  }
  assert.equal(remote,0);
  console.log(JSON.stringify({status:"passed",locales:HTML_LOCALES,pages,keyboard,printPages,unobserved:baseline.counts.unobserved,remote,chromium:browser.version(),coverage:"actual ordinary local snapshots; long localized headings at 320/390 CSS px, 480/680 px height, 200% browser default text"}));
}finally{if(browser)await browser.close();fs.rmSync(root,{recursive:true,force:true});}
