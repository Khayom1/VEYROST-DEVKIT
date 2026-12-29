import test from "node:test";
import assert from "node:assert/strict";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import {renderBadge} from "../src/badge.js";
import {renderSvg} from "../src/svg-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";

const fixture={tool:"VEYROST-DEVKIT",summary:{score:88,grade:"B",filesScanned:1,
  checksPassed:1,checksTotal:1,findings:0},checks:[],findings:[],
  coverage:{complete:true,issues:[]}};

test("a recorded score with an absent or unrecognized grade retains the score without inventing a grade",()=>{
  for(const grade of [undefined,null,"","private-marker","A+","a",false,[],{}]){
    const report={...fixture,summary:{...fixture.summary,grade,label:"private-marker"}};
    assert.match(formatTerminal(report),/88\/100 \(grade not available\)/);
    assert.match(renderMarkdown(report),/88\/100.*grade not available/);
    const badge=renderBadge(88,grade,report.coverage);
    assert.match(badge,/aria-label="Repository health 88\/100, grade not available"/);
    assert.match(badge,/>88\/100 \?<\/text>/);
    const svg=renderSvg(report);
    assert.match(svg,/Repository health score 88 out of 100, grade not available\./);
    assert.match(svg,/GRADE UNAVAILABLE/);
    assert.match(svg,/font-size="92" font-weight="800">\?<\/text>/);
    assert.doesNotMatch(svg+badge,/private-marker/);
    for(const locale of HTML_LOCALES){
      const card=renderHtml(report,locale).match(/<p class="score">[^]*?<\/p>/)[0];
      assert.ok(card.includes("88/100"),locale);
      assert.ok(card.includes(htmlText(locale,"Grade")+": "+htmlText(locale,"not available")),locale);
      assert.doesNotMatch(card,/private-marker/);
    }
  }
});
