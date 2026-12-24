#!/usr/bin/env node
// Actual offline scanner HTML: retain coverage context when navigation jumps
// past the prominent warning at the top of the document.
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
const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-scan-context-"));
const project=path.join(root,"project"),config=path.join(root,"budget.json");
let browser,remote=0,pages=0,jumps=0,qualified=0,axDescriptions=0,printPages=0;
const run=(status,...args)=>{const result=spawnSync(process.execPath,[path.join(repo,"src/cli.js"),project,"--config",config,...args],{encoding:"utf8",timeout:10000});assert.ifError(result.error);assert.equal(result.status,status,result.stderr||result.stdout);return result.stdout;};
async function semanticDescription(cdp,selector,role){
  const {root}=await cdp.send("DOM.getDocument",{depth:0});
  const {nodeId}=await cdp.send("DOM.querySelector",{nodeId:root.nodeId,selector});assert.ok(nodeId,selector+" exists");
  const {nodes}=await cdp.send("Accessibility.getPartialAXTree",{nodeId,fetchRelatives:false});
  const node=nodes.find(item=>item.role?.value===role&&!item.ignored);assert.ok(node,selector+" retains native accessibility role "+role);
  return node.description?.value??"";
}
try{
  fs.mkdirSync(project);fs.writeFileSync(project+"/README.md","# Ordinary workshop notes\n");
  fs.writeFileSync(config,JSON.stringify({maxFileBytes:128}));
  const files=[];
  function capture(partial){
    const report=JSON.parse(run(partial?4:0,"--format","json"));assert.equal(report.coverage.complete,!partial);
    for(const locale of HTML_LOCALES){const file=path.join(root,(partial?"partial-":"complete-")+locale+".html");fs.writeFileSync(file,run(partial?4:0,"--format","html","--locale",locale),{flag:"wx"});files.push({file,locale,partial,report});}
  }
  capture(false);fs.writeFileSync(project+"/notes.md","Ordinary workshop notes.\n".repeat(40));capture(true);
  browser=await chromium.launch({headless:true});
  for(const [width,size] of [[320,16],[390,16],[320,32],[390,32]]){
    const context=await browser.newContext({viewport:{width,height:480},offline:true,serviceWorkers:"block"});await context.route(/^https?:/i,r=>{remote++;return r.abort()});
    try{
      for(const {file,locale,partial,report} of files){
        const page=await context.newPage();
        try{
          const cdp=await context.newCDPSession(page);await cdp.send("Page.setFontSizes",{fontSizes:{standard:size,fixed:Math.round(size*.75)}});await page.goto(pathToFileURL(file).href,{waitUntil:"load",timeout:10000});
          const t=key=>htmlText(locale,key),description=partial?"("+t("incomplete coverage")+")":"",label=locale+" "+(partial?"partial":"complete")+" at "+width+"/"+size;
          assert.equal(await page.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)),size);
          const navigation=page.getByRole("navigation",{name:t("Report contents"),exact:true});
          for(const [id,key,selector,role] of [["checks","Checks","table","table"],["findings","Findings","#report-findings + .report-return-early + ul","list"]]){
            const expected=t(key)+(partial?" "+description:"");
            const link=navigation.locator('a[href="#report-'+id+'"]');assert.equal(await link.innerText(),expected);
            await link.focus();await page.keyboard.press("Enter");await page.waitForFunction(section=>location.hash==="#report-"+section,id);
            const heading=page.getByRole("heading",{name:expected,level:2,exact:true});assert.equal(await heading.getAttribute("id"),"report-"+id);
            assert.equal(await page.locator(":focus").getAttribute("id"),"report-"+id);
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
            const qualifier=heading.locator(".report-section-coverage");
            if(partial){
              assert.equal(await qualifier.innerText(),description);
              const box=await qualifier.boundingBox();assert.ok(box&&box.y>=0&&box.y+box.height<=480,label+" retains the complete coverage qualifier at the focus target");
              assert.equal(await qualifier.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)),size,"the qualifier uses the user's base text size");
              const topWarning=await page.locator(".coverage").boundingBox();assert.ok(topWarning&&topWarning.y+topWarning.height<0,label+" direct jump really passes the top warning");
              assert.equal(await page.locator(selector).getAttribute("aria-describedby"),"report-"+id+"-coverage");
              assert.equal(await semanticDescription(cdp,selector,role),description);axDescriptions++;qualified++;
            }else{
              assert.equal(await qualifier.count(),0,label+" complete evidence has no caveat");
              assert.equal(await page.locator(selector).getAttribute("aria-describedby"),null);
              assert.equal(await semanticDescription(cdp,selector,role),"");
            }
            const returnLink=id==="findings"?page.locator("#report-findings + .report-return-early"):page.locator("#report-checks + .report-table-hint + .report-table-scroll + .report-return");
            if(id==="findings"){
              const box=await returnLink.boundingBox();assert.ok(box&&box.y>=0&&box.y+box.height<=480,label+" early return still reachable after the qualifier");
              assert.equal(await page.locator(selector+" > li").count(),report.findings.length);
              await page.keyboard.press("Tab");assert.ok(await returnLink.evaluate(el=>el===document.activeElement&&el.matches(":focus-visible")));
            }else await returnLink.focus();
            await page.keyboard.press("Enter");await page.waitForFunction(()=>location.hash==="#report-contents");assert.equal(await page.locator(":focus").getAttribute("id"),"report-contents");jumps++;
          }
          assert.ok((await page.locator("main p").allTextContents()).includes(report.findings[0].message));
          if(width===320){
            await page.emulateMedia({media:"print"});assert.equal(await page.locator(".report-section-coverage:visible").count(),partial?2:0);assert.equal(await page.locator(".report-return:visible").count(),0);
            if(partial)assert.ok(await page.locator(".report-section-coverage").evaluateAll(elements=>elements.every(el=>getComputedStyle(el).fontSize===getComputedStyle(document.body).fontSize)),"printed qualifier tracks print body text even with 200% screen default text");
            printPages++;
          }
          pages++;
        }finally{await page.close();}
      }
    }finally{await context.close();}
  }
  assert.equal(remote,0);console.log(JSON.stringify({status:"passed",locales:HTML_LOCALES,pages,jumps,qualified,axDescriptions,printPages,remote,chromium:browser.version(),coverage:"actual complete/incomplete scanner reports; direct section navigation at 320/390, 480 px height, 200% default text, native Chromium AX descriptions"}));
}finally{if(browser)await browser.close();fs.rmSync(root,{recursive:true,force:true});}
