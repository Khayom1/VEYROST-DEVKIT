import test from "node:test";
import assert from "node:assert/strict";
import {formatTerminal} from "../src/report.js";
import {renderMarkdown} from "../src/markdown-report.js";
import {renderHtml} from "../src/html-report.js";

const fixture = {tool:"VEYROST-DEVKIT", generatedAt:"2026-12-28T10:00:00Z",
  summary:{score:88,grade:"B",filesScanned:1,checksPassed:1,checksTotal:1,findings:0}, checks:[],findings:[]};

for (const [name, render, missing, present] of [
  ["terminal",formatTerminal,/Tool version: not available\n/, /Tool version: 0\.3\.0-preview\+fixture\n/],
  ["Markdown",renderMarkdown,/Tool version: not available\n/, /Tool version: 0\.3\.0-preview\+fixture\n/],
  ["HTML",renderHtml,/report-tool-version">not available<\/span>/, /report-tool-version">0\.3\.0-preview\+fixture<\/span>/]
]) {
  test(name+" never presents a non-string or blank value as a recorded tool version",()=>{
    for (const version of [undefined,null,"","   ","\n\t",false,true,42,[],["0.3.0"],{value:"fixture-private"}, {toString(){throw new Error("unexpected coercion")}}]) {
      assert.match(render({...fixture,version}), missing);
    }
    assert.match(render({...fixture,version:"0.3.0-preview+fixture"}),present);
  });
}
