import assert from "node:assert/strict";
import test from "node:test";
import { formatTerminal } from "../src/report.js";

const fixture = {tool:"VEYROST-DEVKIT",summary:{score:88,grade:"B",filesScanned:12,findings:0},
  checks:[],findings:[]};
test("terminal preserves only a recorded canonical UTC capture time",()=>{
  for(const [generatedAt,expected] of [
    ["2026-12-28T05:06:07Z","2026-12-28T05:06:07.000Z"],
    ["2026-12-28T05:06:07.123Z","2026-12-28T05:06:07.123Z"],
    ["2026-02-30T05:06:07Z","not available"],
    ["2026-12-28T05:06:07+05:00","not available"],
    ["2026-12-28","not available"],
    ["2026-12-28T24:00:00Z","not available"],
    [undefined,"not available"],
    ["private-marker\ninvalid","not available"]
  ]){
    const result=formatTerminal({...fixture,generatedAt});
    assert.ok(result.includes("Captured (UTC): "+expected+"\n"));
    assert.doesNotMatch(result,/private-marker/);
  }
});
