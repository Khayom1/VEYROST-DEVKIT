import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderSvg} from "../src/svg-report.js";
import {renderHtml} from "../src/html-report.js";
import * as rendering from "../src/review-render.js";

const doc=fs.readFileSync(new URL("../docs/report-selection.md",import.meta.url),"utf8");
test("coverage guide gives a recovery path rather than a repaired counter",()=>{
  const section=doc.split("### Understand recorded coverage counts")[1].split("These numbers are observations")[0].replace(/\s+/g," ");
  for(const phrase of ["seven reads and two enumerated files",
    "read count as `not available`", "preserve the recorded enumeration and byte count",
    "Older renderers may still display the inconsistent pair verbatim or omit one count",
    "neither zero nor a repair of the original JSON",
    "capture fresh evidence before relying on these counts",
    "Do not edit the original counters"]){
    assert.ok(section.includes(phrase),phrase);
  }
});

test("documented impossible pair and zero control preserve original evidence",()=>{
  const modern=typeof rendering.reportReadCount==="function";
  if(process.env.VEYROST_READ_COUNT_EXPECT!==undefined)
    assert.equal(modern,process.env.VEYROST_READ_COUNT_EXPECT==="1");
  for(const [read,discovered] of [[7,2],[0,2],[2,2]]){
    const report={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",filesScanned:discovered,
      checksPassed:0,checksTotal:0,findings:0},checks:[],findings:[],recommendations:[],
      coverage:{complete:false,issues:[],counts:{filesRead:read,filesDiscovered:discovered,bytesRead:9}}};
    const before=JSON.stringify(report);
    const terminal=formatTerminal(report),markdown=renderMarkdown(report),svg=renderSvg(report),html=renderHtml(report);
    if(modern){
      const display=read>discovered?"not available":String(read);
      for(const output of [terminal,markdown,html]) assert.ok(output.includes("Read "+display+" of "+discovered+" enumerated files"),output);
      assert.ok(svg.includes(display+"/"+discovered+" FILES READ"));
      assert.ok(svg.includes("Files enumerated: "+discovered+". Files read: "+display+"."));
      for(const output of [terminal,markdown,html]) assert.match(output,/9 bytes read/);
    }else{
      // Historical lane renders raw read counts; the guide must not promise the new behavior.
      assert.ok(terminal.includes("Files read: "+read)||terminal.includes("Read "+read+" of "+discovered));
      assert.ok(svg.includes("FILES")||svg.includes("Files enumerated"));
    }
    assert.equal(JSON.stringify(report),before);
  }
});

test("check summary guidance separates presentation from the original gate",()=>{
  const section=doc.split("The same consistency principle applies to summary checks.")[1].split("These numbers are observations")[0].replace(/\s+/g," ");
  for(const phrase of ["`summary.checksPassed` of seven with `summary.checksTotal` of two",
    "passed count as `not available` while retaining the recorded total",
    "SVG description agrees with its visible label",
    "Older reports may show the impossible ratio or omit the summary",
    "does not recalculate individual check decisions, scores, or the original JSON",
    "recapture before making a gate decision"]){
    assert.ok(section.includes(phrase),phrase);
  }
});

test("version-aware summary examples preserve the stored check evidence",()=>{
  const modern=typeof rendering.reportPassedCount==="function";
  if(process.env.VEYROST_PASSED_COUNT_EXPECT!==undefined)
    assert.equal(modern,process.env.VEYROST_PASSED_COUNT_EXPECT==="1");
  for(const [passed,total] of [[7,2],[0,2],[2,2]]){
    const report={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",filesScanned:2,
      checksPassed:passed,checksTotal:total,findings:0},checks:[],findings:[],recommendations:[],
      coverage:{complete:false,issues:[],counts:{filesRead:1,filesDiscovered:2,bytesRead:9}}};
    const before=JSON.stringify(report),md=renderMarkdown(report),svg=renderSvg(report),html=renderHtml(report);
    if(modern){
      const display=passed>total?"not available":String(passed);
      assert.ok(md.includes("Checks passed | "+display+"/"+total+" |"));
      assert.ok(html.includes(display+"/"+total+" checks passed"));
      assert.ok(svg.includes(display+"/"+total+" CHECKS PASSED"));
      assert.ok(svg.includes("Checks passed: "+display+" of "+total+"."));
    }else{
      assert.ok(md.includes(passed+"/"+total)||!md.includes("Checks passed"));
      assert.ok(html.includes(passed+"/"+total)||!html.includes("checks passed"));
    }
    assert.equal(JSON.stringify(report),before);
  }
});

test("severity count guidance does not turn totals into reconstructed evidence",()=>{
  const section=doc.split("Severity totals provide a separate consistency check.")[1].split("These numbers are observations")[0].replace(/\s+/g," ");
  for(const phrase of ["severity counts sum to more than `summary.findings`",
    "high/critical subtotal as `not available`",
    "HTML and Markdown severity summaries also remain neutral",
    "Recorded individual findings and the original JSON are preserved",
    "Missing buckets are not inferred to be zero",
    "does not recompute the score or gate",
    "Older renderers may still display the inconsistent counts or omit the breakdown"]){
    assert.ok(section.includes(phrase),phrase);
  }
});

test("version-aware severity examples keep recorded individual findings",()=>{
  const modern=typeof rendering.inconsistentSeverityCounts==="function";
  if(process.env.VEYROST_SEVERITY_COUNT_EXPECT!==undefined)
    assert.equal(modern,process.env.VEYROST_SEVERITY_COUNT_EXPECT==="1");
  for(const [total,high] of [[1,3],[1,1]]){
    const report={tool:"VEYROST-DEVKIT",summary:{score:80,grade:"B",filesScanned:2,
      checksPassed:0,checksTotal:0,findings:total,severity:{critical:0,high}},
      checks:[],findings:[{severity:"high",title:"Fixture finding",message:"Ordinary evidence."}],recommendations:[],
      coverage:{complete:false,issues:[],counts:{filesRead:1,filesDiscovered:2,bytesRead:9}}};
    const before=JSON.stringify(report),terminal=formatTerminal(report),md=renderMarkdown(report),html=renderHtml(report);
    if(modern){
      const invalid=high>total;
      assert.ok(terminal.includes(invalid?"not available high/critical":"1 high/critical"));
      assert.ok(md.includes(invalid?"**Observed findings by severity:** not available":"**Observed findings by severity:** High: 1"));
      assert.ok(html.includes(invalid?"<strong>Observed findings by severity:</strong> not available":"High: 1"));
    }else{
      assert.ok(terminal.includes(high+" high/critical"));
      assert.ok(md.includes("High: "+high)||!md.includes("Observed findings by severity"));
    }
    for(const output of [terminal,md,html])assert.ok(output.includes("Fixture finding"));
    assert.equal(JSON.stringify(report),before);
  }
});
