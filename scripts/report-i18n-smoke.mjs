#!/usr/bin/env node
// Offline acceptance of real CLI HTML reports. Requires the same optional local
// Playwright setup as report-browser-smoke.mjs; not a runtime dependency.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { HTML_LOCALES, htmlDocumentLanguage, htmlText } from "../src/html-locale.js";

const repo = path.dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
if (!process.env.DEVKIT_PLAYWRIGHT_DIR) throw new Error("Set DEVKIT_PLAYWRIGHT_DIR to a temporary pinned Playwright installation.");
const require = createRequire(path.join(path.resolve(process.env.DEVKIT_PLAYWRIGHT_DIR), "package.json"));
const { chromium } = require("playwright");
const temp = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "devkit-i18n-browser-"));
const project = path.join(temp,"project"), config = path.join(temp,"budget.json");
const before = path.join(temp,"before.json"), after = path.join(temp,"after.json");
let browser, remote=0, pages=0, keyboard=0, scrolls=0, printPages=0, pdfs=0, captionChecks=0, captionScrollChecks=0, forcedThemeChecks=0, forcedThemeKeyboard=0, forcedThemePrint=0, minimumForcedNoteContrast=Infinity;
const files=[];
const run=(status,bin,args)=>{
  const result=spawnSync(process.execPath,[path.join(repo,"src",bin),...args],{encoding:"utf8",timeout:10000});
  assert.ifError(result.error);assert.equal(result.status,status,result.stderr || result.stdout);return result.stdout;
};
const save=(name,html,locale,comparison,partial)=>{
  const file=path.join(temp,name+".html");fs.writeFileSync(file,html,{flag:"wx"});files.push({name,file,locale,comparison,partial});
};
const normalize=value=>value.replace(/\s+/g," ").trim();
// Preserve prior assertions; these writing systems can acquire extraction-only
// whitespace around line breaks or shaped characters in PDFs.
const pdfText=(value,locale)=>["zh","hi","ja"].includes(locale)?normalize(value).normalize("NFC").replace(/\s/gu,""):normalize(value);

// Measure text, not just the caption box: a native table-caption can be wider than
// its local scrolling viewport even when the whole document has no overflow.
function forcedNoteContrast(palette) {
  const luminance = color => {
    const rgb = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[^)]+)?\)$/);
    assert.ok(rgb, "a browser-computed RGB color is available");
    const linear = rgb.slice(1,4).map(value=>{const c=Number(value)/255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4;});
    return .2126*linear[0]+.7152*linear[1]+.0722*linear[2];
  };
  const [dark,light]=[luminance(palette.foreground),luminance(palette.canvas)].sort((a,b)=>a-b);
  return (light+.05)/(dark+.05);
}
function captionFits(region) {
  return region.evaluate(element=>{
    const bounds=element.getBoundingClientRect(),caption=element.querySelector("caption");
    const range=document.createRange();range.selectNodeContents(caption);
    const text=[...range.getClientRects()].filter(rect=>rect.width>0);
    return text.length>0&&text.every(rect=>rect.left>=bounds.left-1&&rect.right<=bounds.right+1);
  });
}
try {
  fs.mkdirSync(project);fs.writeFileSync(path.join(project,"README.md"),"# Ordinary workshop notes\n");
  fs.writeFileSync(config,JSON.stringify({maxFileBytes:128}));
  run(0,"review-cli.js",["snapshot",project,"--config",config,"--output",before]);
  const complete=JSON.parse(run(0,"cli.js",[project,"--config",config,"--format","json"]));
  const completeReview=JSON.parse(run(0,"review-cli.js",["compare",before,before,"--format","json"]));
  for (const locale of HTML_LOCALES) {
    save("scan-"+locale,run(0,"cli.js",[project,"--config",config,"--format","html","--locale",locale]),locale,false,false);
    save("compare-"+locale,run(0,"review-cli.js",["compare",before,before,"--format","html","--locale",locale]),locale,true,false);
  }
  fs.writeFileSync(path.join(project,"notes.md"),"Ordinary workshop notes.\n".repeat(24));
  run(4,"review-cli.js",["snapshot",project,"--config",config,"--output",after]);
  const incomplete=JSON.parse(run(4,"cli.js",[project,"--config",config,"--format","json"]));
  const incompleteReview=JSON.parse(run(4,"review-cli.js",["compare",before,after,"--format","json"]));
  for (const locale of HTML_LOCALES) {
    save("scan-partial-"+locale,run(4,"cli.js",[project,"--config",config,"--format","html","--locale",locale]),locale,false,true);
    save("compare-partial-"+locale,run(4,"review-cli.js",["compare",before,after,"--format","html","--locale",locale]),locale,true,true);
  }
  browser=await chromium.launch({headless:true});
  const hasPdfText=spawnSync("pdftotext",["-v"],{encoding:"utf8"}).status===0;
  for (const [width,size] of [[320,16],[390,16],[320,32],[390,32],[640,16],[1280,16]]) {
    const context=await browser.newContext({viewport:{width,height:800},offline:true,serviceWorkers:"block"});
    await context.route(/^https?:/i, r=>{remote++;return r.abort();});
    for (const {file,name,locale,comparison,partial} of files) {
      const page=await context.newPage();
      try {
        const errors=[];page.on("pageerror",error=>errors.push(error.message));
        const cdp=await context.newCDPSession(page);await cdp.send("Page.setFontSizes",{fontSizes:{standard:size,fixed:Math.round(size*.75)}});
        await page.goto(pathToFileURL(file).href,{waitUntil:"load",timeout:10000});
        const t=key=>htmlText(locale,key), label=name+" at "+width+"/"+size;
        assert.equal(await page.locator("html").getAttribute("lang"),htmlDocumentLanguage(locale),label);
        const nav=page.getByRole("navigation",{name:t("Report contents"),exact:true});assert.equal(await nav.count(),1,label);
        assert.equal(await page.getByRole("heading",{name:t("In this report"),exact:true}).count(),1,label);
        assert.equal(await page.getByRole("group",{name:t("Report colors"),exact:true}).count(),1,label);
        const theme=page.getByRole("group",{name:t("Report colors"),exact:true});
        await theme.getByRole("radio",{name:t("Light"),exact:true}).check();
        await theme.getByRole("radio",{name:t("Dark"),exact:true}).check();
        assert.ok(await theme.getByRole("radio",{name:t("Dark"),exact:true}).isChecked());
        const forcedNote=page.locator(".report-forced-colors-note");
        assert.equal(await forcedNote.isVisible(),false,"ordinary themes do not show the system-color explanation");
        if((width===320&&size===16)||(width===390&&size===32)){
          for(const palette of ["light","dark"]){
            await page.emulateMedia({forcedColors:"active",colorScheme:palette});
            assert.ok(await page.evaluate(()=>matchMedia("(forced-colors:active)").matches));
            assert.equal(await theme.isVisible(),false,label+" forced colors hide ineffective radios");
            assert.equal(await page.getByRole("radio").count(),0);
            assert.ok(await forcedNote.isVisible());
            assert.equal(await forcedNote.innerText(),t("System high-contrast colors are active; report color choices are unavailable."));
            const colors=await forcedNote.evaluate(note=>{
              const main=getComputedStyle(document.querySelector("main")).backgroundColor;
              return {foreground:getComputedStyle(note).color,canvas:main.endsWith(", 0)")?getComputedStyle(document.body).backgroundColor:main};
            });
            const contrast=forcedNoteContrast(colors);minimumForcedNoteContrast=Math.min(minimumForcedNoteContrast,contrast);
            assert.ok(contrast>=4.5,label+" system note contrast meets the ordinary text threshold");
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
            const last=nav.getByRole("link").last();await last.focus();await page.keyboard.press("Tab");
            assert.ok(await page.locator(":focus").evaluate(el=>!el.closest(".report-theme")&&el!==document.body),label+" keyboard skips the hidden group");
            forcedThemeKeyboard++;forcedThemeChecks++;
            await page.emulateMedia({media:"print"});assert.equal(await forcedNote.isVisible(),false);assert.equal(await theme.isVisible(),false);forcedThemePrint++;
            await page.emulateMedia({media:"screen",forcedColors:"none",colorScheme:palette});
            assert.equal(await forcedNote.isVisible(),false);assert.ok(await theme.isVisible());
            assert.ok(await theme.getByRole("radio",{name:t("Dark"),exact:true}).isChecked(),"manual preference survives forced mode without storage");
          }
        }
        const metrics=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,body:document.body.scrollWidth,root:parseFloat(getComputedStyle(document.documentElement).fontSize)}));
        assert.equal(metrics.root,size,label+" uses requested font size");
        assert.ok(metrics.doc<=width+1&&metrics.body<=width+1,label+" reflows without page overflow: "+JSON.stringify(metrics));
        const body=await page.locator("body").innerText();
        assert.ok(body.includes(t(partial?"INCOMPLETE":"COMPLETE")),label+" retains coverage status");
        const source=partial?incomplete:complete;
        const finding=comparison?(partial?incompleteReview:completeReview).persisting[0]:source.findings[0];
        const evidence=await page.locator("main p").allTextContents();
        assert.ok(evidence.includes(finding.message),label+" preserves actual English evidence");
        if(locale!=="en") {
          assert.ok(body.includes(t("Raw findings, messages and identifiers remain in their original language.")));
          assert.ok(await page.locator('span[lang="en"]').count()>0,label+" has source-language fallback");
        }
        const link=nav.locator('a[href="#report-coverage"]');await link.focus();await page.keyboard.press("Enter");
        await page.waitForFunction(()=>location.hash==="#report-coverage");
        assert.equal(await page.locator(":focus").getAttribute("id"),"report-coverage");
        const back=page.locator('.report-return[href="#report-contents"]').first();
        assert.equal(await back.innerText(),t("Back to contents"));await back.focus();await page.keyboard.press("Enter");
        await page.waitForFunction(()=>location.hash==="#report-contents");assert.equal(await page.locator(":focus").getAttribute("id"),"report-contents");keyboard++;
        for (const region of await page.locator(".report-table-scroll").all()) {
          const caption=await region.locator("caption").innerText();
          assert.equal(await page.getByRole("table",{name:caption,exact:true}).count(),1,label+" keeps the native caption as the accessible table name");
          const localScroll=await region.evaluate(el=>getComputedStyle(el).display!=="contents");
          if(localScroll){
            assert.ok(await captionFits(region),label+" shows the entire caption before scrolling: "+caption);captionChecks++;
          }
          const overflow=localScroll&&await region.evaluate(el=>el.scrollWidth>el.clientWidth+1);
          if(overflow){
            const id=await region.getAttribute("aria-describedby");assert.ok(id&&await page.locator("#"+id).isVisible());
            assert.equal(await page.locator("#"+id).innerText(),t("Scroll sideways if needed to read all columns (Left/Right keys)."));
            await region.focus();await page.keyboard.press("ArrowRight");await page.waitForFunction(()=>document.activeElement.scrollLeft>0);
            assert.equal(await page.evaluate(()=>window.scrollX),0);scrolls++;
            assert.ok(await captionFits(region),label+" caption remains visible after keyboard scrolling: "+caption);
            // Check the furthest position as well, without hundreds of simulated key repeats.
            await region.evaluate(el=>el.scrollLeft=el.scrollWidth);
            assert.ok(await captionFits(region),label+" caption stays within the scrollport at the far edge: "+caption);
            captionScrollChecks++;
            await region.evaluate(el=>el.scrollLeft=0);
          }
        }
        if(width===320&&size===16){
          const visibleEvidence=await page.locator("main").evaluate(main=>[...main.children].filter(el=>!el.matches("nav,.report-return,.report-theme,.report-table-hint,.report-forced-colors-note")).flatMap(el=>el.tagName==="SECTION"?[...el.children].filter(child=>!child.matches(".report-return")).map(child=>child.innerText.replace(/\s+/g," ").trim()):[el.innerText.replace(/\s+/g," ").trim()]));
          await page.emulateMedia({media:"print"});
          assert.equal(await theme.isVisible(),false);
          assert.ok(await page.locator(".report-table-scroll").evaluateAll(regions=>regions.every(region=>getComputedStyle(region).display==="contents")));
          assert.ok(await page.locator("caption").evaluateAll(captions=>captions.every(caption=>getComputedStyle(caption).position==="static")),"print keeps the original native caption layout");
          const printEvidence=await page.locator("main").evaluate(main=>[...main.children].filter(el=>!el.matches("nav,.report-return,.report-theme,.report-table-hint,.report-forced-colors-note")).flatMap(el=>el.tagName==="SECTION"?[...el.children].filter(child=>!child.matches(".report-return")).map(child=>child.innerText.replace(/\s+/g," ").trim()):[el.innerText.replace(/\s+/g," ").trim()]));
          assert.deepEqual(printEvidence,visibleEvidence,label+" print retains evidence");printPages++;
          if(hasPdfText&&comparison&&partial){
            const pdf=path.join(temp,name+".pdf");await page.pdf({path:pdf,format:"A4",preferCSSPageSize:true});
            const extracted=spawnSync("pdftotext",[pdf,"-"],{encoding:"utf8",timeout:10000});assert.equal(extracted.status,0,extracted.stderr);
            assert.ok(pdfText(extracted.stdout,locale).includes(pdfText(t("Before snapshot"),locale)),label+" PDF retains translated heading");
            assert.ok(normalize(extracted.stdout).includes("AFTER_INCOMPLETE"),label+" PDF retains original reason code");pdfs++;
          }
        }
        assert.deepEqual(errors,[]);pages++;
      } finally {await page.close();}
    }
    await context.close();
  }
  assert.equal(remote,0,"standalone localized reports make no network requests");
  console.log(JSON.stringify({status:"passed",locales:HTML_LOCALES,pages,keyboard,scrolls,captionChecks,captionScrollChecks,printPages,pdfs,forcedThemeChecks,forcedThemeKeyboard,forcedThemePrint,minimumForcedNoteContrast,remote,chromium:browser.version(),limitations:"Linux/Chromium emulated viewports and PDF; not physical devices, native screen readers or other browser engines"}));
} finally {if(browser)await browser.close();fs.rmSync(temp,{recursive:true,force:true});}
