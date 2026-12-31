import test from "node:test";
import assert from "node:assert/strict";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";
import {HTML_LOCALES,htmlText} from "../src/html-locale.js";

const base={tool:"VEYROST-DEVKIT",summary:{score:88,grade:"B",findings:0},checks:[],coverage:{complete:true,issues:[]}};

test("missing or contradictory empty finding list is not evidence of no findings",()=>{
  for(const [list,count] of [[undefined,0],[null,0],["private-marker",0],[{},0],[[],3]]){
    const fixture={...base,summary:{...base.summary,findings:count},findings:list};
    const original=JSON.stringify(fixture);
    const text=formatTerminal(fixture),md=renderMarkdown(fixture);
    assert.match(text,/Findings list: not available/);
    assert.match(md,/Findings list: not available/);
    assert.doesNotMatch(text+md,/No findings were observed|Keep checks passing|private-marker/);
    for(const locale of HTML_LOCALES){
      const html=renderHtml(fixture,locale);
      assert.ok(html.includes('<p>'+htmlText(locale,"Findings")+': '+htmlText(locale,"not available")+'</p>'),locale);
      assert.ok(!html.includes(htmlText(locale,"No findings were observed within the inspected scope.")),locale);
      assert.doesNotMatch(html,/private-marker/);
    }
    assert.equal(JSON.stringify(fixture),original);
  }
});

test("recorded empty finding list still renders the ordinary empty state",()=>{
  for(const count of [0,undefined]){
    const fixture={...base,summary:{...base.summary,findings:count},findings:[]};
    assert.match(formatTerminal(fixture),/No findings were observed/);
    assert.match(renderMarkdown(fixture),/No findings were observed/);
    for(const locale of HTML_LOCALES) assert.ok(renderHtml(fixture,locale).includes(htmlText(locale,"No findings were observed within the inspected scope.")));
  }
});
