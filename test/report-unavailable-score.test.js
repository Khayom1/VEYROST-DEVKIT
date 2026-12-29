import test from "node:test";
import assert from "node:assert/strict";
import { formatTerminal } from "../src/report.js";
import { renderMarkdown } from "../src/markdown-report.js";
import { renderHtml } from "../src/html-report.js";
import { HTML_LOCALES, htmlText } from "../src/html-locale.js";

const fixture = {tool:"VEYROST-DEVKIT", summary:{score:0,grade:"F",filesScanned:0,
  checksPassed:0,checksTotal:1,findings:0}, checks:[], findings:[]};

test("missing or invalid scores do not acquire a numeric scale or letter grade in full reports", () => {
  for (const coverage of [undefined, {complete:false,issues:[]}, {complete:true,issues:[]}]) {
    for (const score of [undefined,null,"","88",false,-1,101,NaN,Infinity]) {
      const report = {...fixture,coverage,summary:{...fixture.summary,score}};
      const term = formatTerminal(report);
      const md = renderMarkdown(report);
      assert.match(term, /score(?: \(provisional\))?: not available \(grade not available\)/i);
      assert.doesNotMatch(term, /\/100|Grade F/);
      assert.match(md, /score(?: \(provisional\))? \| \*\*not available\*\* \(grade not available\)/i);
      assert.doesNotMatch(md, /\/100|\(F\)/);
      for (const locale of HTML_LOCALES) {
        const card = renderHtml(report,locale).match(/<p class="score">[^]*?<\/p>/)[0];
        assert.ok(card.includes('<span class="score-value">'+htmlText(locale,"not available")+'</span>'));
        assert.ok(card.includes('<small class="score-grade">'+htmlText(locale,"Grade")+': '+htmlText(locale,"not available")+'</small>'));
        assert.doesNotMatch(card, /\/100|>F<|Grade F/);
      }
    }
  }
});

test("a recorded zero keeps its existing score and verified or provisional grade presentation", () => {
  const complete = {...fixture,coverage:{complete:true,issues:[]}};
  assert.match(formatTerminal(complete), /Health score: 0\/100 \(Grade F\)/);
  assert.match(renderMarkdown(complete), /0\/100 \(F\)/);
  assert.match(renderHtml(complete), /<span class="score-value">0\/100<\/span> <small class="score-grade">Grade F/);
  assert.match(formatTerminal(fixture), /0\/100 \(grade not verified\)/);
  assert.match(renderMarkdown(fixture), /0\/100/);
  assert.match(renderHtml(fixture), /0\/100<\/span> <small class="score-grade">Provisional score; grade not verified/);
});
