import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseReviewArgs, runReview } from "../src/review-cli.js";
import { isHtmlLocale } from "../src/html-locale.js";
import { REVIEW_LOCALES } from "../src/review-locale.js";

const entry = fileURLToPath(new URL("../src/review-cli.js", import.meta.url));
const headings = {
  en:"VEYROST REVIEW — local command guide", tg:"VEYROST REVIEW — роҳнамои фармонҳои маҳаллӣ",
  ru:"VEYROST REVIEW — справочник локальных команд", uz:"VEYROST REVIEW — mahalliy buyruqlar qo‘llanmasi",
  tr:"VEYROST REVIEW — yerel komut kılavuzu", es:"VEYROST REVIEW — guía de comandos locales",
  fr:"VEYROST REVIEW — guide des commandes locales", de:"VEYROST REVIEW — Anleitung für lokale Befehle",
  pt:"VEYROST REVIEW — guia de comandos locais",
  it:"VEYROST REVIEW — guida ai comandi locali", id:"VEYROST REVIEW — panduan perintah lokal",
  az:"VEYROST REVIEW — yerli əmrlər bələdçisi",
      zh:"VEYROST REVIEW — 本地命令指南", hi:"VEYROST REVIEW — स्थानीय कमांड मार्गदर्शिका", ja:"VEYROST REVIEW — ローカルコマンドガイド"
};
function run(cwd,...args) {
  const result = spawnSync(process.execPath,[entry,...args],{ encoding:"utf8",cwd,timeout:10000 });
  assert.ifError(result.error);
  assert.equal(result.signal,null);
  return result;
}
function fixture(t) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-guide-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.writeFileSync(path.join(root,"BEFORE.json"),"private-local-not-a-report\n");
  fs.writeFileSync(path.join(root,"veyrost.config.json"),"{private-invalid-config\n");
  return root;
}

test("static guide emits 15 localized command guides with explicit saved-artifact examples only", t => {
  const root = fixture(t);
  const before = fs.readFileSync(path.join(root,"BEFORE.json"));
  const config = fs.readFileSync(path.join(root,"veyrost.config.json"));
  assert.deepEqual(Object.keys(headings), REVIEW_LOCALES);
  const plain = run(root,"guide");
  assert.equal(plain.status,0,plain.stderr);
  assert.equal(plain.stderr,"");
  assert.equal(plain.stdout,run(root,"guide","--locale=en").stdout);
  for (const [locale,heading] of Object.entries(headings)) {
    const result = run(root,"guide","--locale",locale);
    assert.equal(result.status,0,result.stderr);
    assert.equal(result.stderr,"");
    assert.ok(result.stdout.startsWith(heading+"\n"));
    assert.equal(result.stdout,run(root,"guide","--locale="+locale).stdout);
    for (const command of [
      `veyrost-review inspect SNAPSHOT.json --locale ${locale}`,
      "veyrost-review inspect SNAPSHOT.json --json",
      `veyrost-review compare BEFORE.json AFTER.json --format summary --locale ${locale}`,
      "veyrost-review compare BEFORE.json AFTER.json --format summary-json",
      `veyrost-review compare BEFORE.json AFTER.json --format html --locale ${isHtmlLocale(locale) ? locale : "en"}`,
      "veyrost-review compare --help"
    ]) assert.ok(result.stdout.includes(command),command);
    if (["it","id","az","zh","hi","ja"].includes(locale)) assert.ok(result.stdout.includes(`veyrost-review compare BEFORE.json AFTER.json --format summary-md --locale ${locale}`));
    if (["zh","hi","ja"].includes(locale)) {
      assert.ok(result.stdout.includes(`veyrost-review inspect SNAPSHOT.json --format markdown --locale ${locale}`));
    }
    // Parse the fixed examples to detect stale option combinations without executing them.
    for (const line of result.stdout.split("\n").filter(line=>line.startsWith("  veyrost-review "))) {
      const parsed=parseReviewArgs(line.trim().split(" ").slice(1));
      assert.ok(["inspect","compare"].includes(parsed.command));
      assert.equal(parsed.output,null);
    }
    for (const code of ["0","1","2","3","4"]) assert.ok(result.stdout.split("\n").some(line=>line.startsWith(code+" — ")),locale+":"+code);
    assert.ok(result.stdout.includes("--fail-on none"));
    assert.doesNotMatch(result.stdout,/private-local-not-a-report|private-invalid-config|\u001b|\ufffd/);
    if(locale!=="en") assert.notEqual(result.stdout,plain.stdout);
  }
  assert.deepEqual(fs.readdirSync(root).sort(),["BEFORE.json","veyrost.config.json"]);
  assert.deepEqual(fs.readFileSync(path.join(root,"BEFORE.json")),before);
  assert.deepEqual(fs.readFileSync(path.join(root,"veyrost.config.json")),config);
});

test("guide does not perform filesystem operations after loading the command", t => {
  const root = fixture(t);
  const methods = ["readFileSync","openSync","readSync","readdirSync","statSync","lstatSync",
    "realpathSync","accessSync","existsSync","writeFileSync","appendFileSync","mkdirSync",
    "renameSync","unlinkSync"];
  const calls = [];
  const mocks = methods.map(name=>t.mock.method(fs,name,()=>{
    calls.push(name);
    throw new Error("not a guide action");
  }));
  const outputs = [];
  try {
    for (const locale of Object.keys(headings)) {
      let stdout="",stderr="";
      const status=runReview(["guide","--locale",locale],{
        stdout:{write(value){stdout+=value;}},stderr:{write(value){stderr+=value;}}
      });
      outputs.push({status,stdout,stderr,locale});
    }
    for (const argv of [
      ["guide","private-target"],["guide","--output","private-file"],
      ["guide","--locale","private-invalid"]
    ]) {
      let stdout="",stderr="";
      const status=runReview(argv,{
        stdout:{write(value){stdout+=value;}},stderr:{write(value){stderr+=value;}}
      });
      outputs.push({status,stdout,stderr,locale:null});
    }
  } finally {
    for (const mock of mocks) mock.mock.restore();
  }
  assert.deepEqual(calls,[]);
  for (const {status,stdout,stderr,locale} of outputs) {
    if (locale === null) {
      assert.equal(status,2);
      assert.equal(stdout,"");
      assert.match(stderr,/^VEYROST REVIEW:/);
      assert.doesNotMatch(stderr,/private-/);
    } else {
      assert.equal(status,0);
      assert.equal(stderr,"");
      assert.ok(stdout.startsWith(headings[locale]));
    }
  }
  assert.deepEqual(fs.readdirSync(root).sort(),["BEFORE.json","veyrost.config.json"]);
});

test("guide help is English and invalid guide intent is rejected without reading or writing", t => {
  const root=fixture(t);
  const help=run(root,"guide","--help");
  assert.equal(help.status,0,help.stderr);
  assert.equal(help.stdout,run(root,"help","guide").stdout);
  assert.match(help.stdout,/--locale.*en, tg, ru, uz, tr, es, fr, de, pt/);
  assert.match(help.stdout,/does not execute/i);
  assert.match(run(root,"--help").stdout,/veyrost-review guide/);
  for (const args of [
    ["private-positional"],["--output","private-output.json"],["--json"],
    ["--locale","private-locale"],["--locale"],["--locale="],["--locale=tg","--locale=ru"],
    ["--config","private-config"],["--fail-on","none"],["--format","json"],["--version"]
  ]) {
    const result=run(root,"guide",...args);
    assert.equal(result.status,2,result.stderr);
    assert.equal(result.stdout,"");
    assert.match(result.stderr,/^VEYROST REVIEW:/);
    assert.doesNotMatch(result.stderr,/private-positional|private-output|private-locale|private-config/);
  }
  assert.deepEqual(fs.readdirSync(root).sort(),["BEFORE.json","veyrost.config.json"]);
});
