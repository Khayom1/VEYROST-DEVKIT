import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {renderHtml} from "../src/html-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";
import {safeHtml} from "../src/review-render.js";

const doc=fs.readFileSync(new URL("../docs/report-selection.md",import.meta.url),"utf8");
const label="Coverage issue list unavailable or incomplete; only readable recorded issues are shown.";
const action="Capture fresh evidence with recorded coverage before using a gate.";

test("HTML guide distinguishes localized guidance from original issue evidence and browser acceptance",()=>{
  const section=doc.split("### Recover coverage before acting on recommendations")[1]
    .split("### Understand recorded coverage counts")[0].replace(/\s+/g," ");
  for(const phrase of ["Newer HTML scanner reports show the same unavailable-list notice",
    "in the selected supported HTML interface language","preserve readable recorded issue codes and paths as original evidence",
    "Older HTML renderers may fail to display malformed issue data",
    "The underlying JSON remains unchanged","not new evidence and not a browser test"]){
    assert.ok(section.includes(phrase),phrase);
  }
});

test("version-aware HTML recovery keeps original synthetic evidence in all supported locales",()=>{
  const modern=String(renderHtml).includes(label);
  if(process.env.VEYROST_HTML_ISSUE_LIST_EXPECT!==undefined)
    assert.equal(modern,process.env.VEYROST_HTML_ISSUE_LIST_EXPECT==="1");
  const base={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",filesScanned:1,
    checksPassed:0,checksTotal:0,findings:0},checks:[],findings:[]};
  for(const locale of HTML_LOCALES){
    for(const issues of [undefined,null,[null,{code:"LIMIT",path:"ordinary<&>.txt"},{code:"MAX_ISSUES",path:"other.txt"}]]){
      const report={...base,coverage:{complete:true,counts:{filesRead:1,filesDiscovered:2,bytesRead:10},issues}};
      const original=JSON.stringify(report);
      if(modern){
        const html=renderHtml(report,locale);
        assert.ok(html.includes(safeHtml(htmlText(locale,label))),locale);
        assert.ok(html.includes(safeHtml(htmlText(locale,action))),locale);
        assert.ok(!html.includes(safeHtml(htmlText(locale,"No coverage issues were recorded."))),locale);
        assert.ok(html.includes(safeHtml(htmlText(locale,"Provisional score; grade not verified"))),locale);
        if(Array.isArray(issues)){
          assert.ok(html.includes("ordinary&lt;&amp;&gt;.txt"),locale);
          assert.match(html,/MAX_ISSUES/);
        }
      }else assert.throws(()=>renderHtml(report,locale),TypeError);
      assert.equal(JSON.stringify(report),original);
    }
  }
});
