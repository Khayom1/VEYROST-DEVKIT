import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { HTML_LOCALES } from "../src/html-locale.js";

test("README distinguishes documentation languages from the installed report locale list", () => {
  const readme = fs.readFileSync(new URL("../README.md",import.meta.url),"utf8");
  const section = readme.split("## Choose the HTML report language")[1].split("## Configuration")[0];
  assert.match(section,/Translated installation guides do not establish installed interface support/);
  assert.match(section,/Newer source revisions may also list/);
  for(const locale of ["en","tg","ru","uz","tr","es","fr","de","pt","it","id","az","zh","hi","ja"]){
    assert.ok(section.includes("(`"+locale+"`") || section.includes("(`"+locale+"`,"),locale);
  }
  for(const [file,args] of [["../src/cli.js",["--help"]],["../src/review-cli.js",["compare","--help"]]]){
    const result=spawnSync(process.execPath,[fileURLToPath(new URL(file,import.meta.url)),...args],
      {encoding:"utf8",timeout:10000});
    assert.ifError(result.error);
    assert.equal(result.status,0,result.stderr);
    assert.ok(result.stdout.includes(HTML_LOCALES.join(", ")),result.stdout);
    assert.match(result.stdout,/--locale/);
  }
});
