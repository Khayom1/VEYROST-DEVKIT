import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseReviewArgs, reviewHelp, runReview } from "../src/review-cli.js";
import { REVIEW_LOCALES, REVIEW_LOCALE_LIST, reviewText } from "../src/review-locale.js";
import { HTML_LOCALES, HTML_LOCALE_LIST, htmlText, isHtmlLocale } from "../src/html-locale.js";

test("local human-review locale registry is separate from HTML and preserves existing labels", () => {
  assert.deepEqual(REVIEW_LOCALES, ["en","tg","ru","uz","tr","es","fr","de","pt","it","id","az","zh","hi","ja"]);
  // The old nine continue to use the same original wording.
  for (const locale of REVIEW_LOCALES.slice(0,9)) {
    for (const key of ["Coverage","COMPLETE","INCOMPLETE","PASS","FAIL","INCOMPATIBLE","Observed scores (provisional)"]) {
      assert.equal(reviewText(locale,key),htmlText(locale,key));
    }
  }
  const titles = {it:"Revisione VEYROST",id:"Tinjauan VEYROST",az:"VEYROST baxışı",zh:"VEYROST 审查",hi:"VEYROST समीक्षा",ja:"VEYROST レビュー"};
  for (const locale of REVIEW_LOCALES.slice(9)) {
    for (const code of ["PASS","FAIL","COMPLETE","INCOMPLETE","INCOMPATIBLE"]) {
      assert.ok(reviewText(locale,"VEYROST review — {status}",{status:reviewText(locale,code)}).startsWith(titles[locale]));
      assert.ok(reviewText(locale,code).endsWith("(" + code + ")"));
    }
    for (const threshold of ["critical","high","medium","low","info","none"]) assert.ok(reviewText(locale,threshold));
    assert.ok(reviewText(locale,"{status} · {read}/{discovered} files read · {bytes} bytes",{status:"COMPLETE",read:2,discovered:7,bytes:123}).includes("2/7"));
  }
  assert.ok(reviewHelp("compare").includes("HTML: " + HTML_LOCALE_LIST));
  assert.ok(reviewHelp("compare").includes("summary/summary-md: " + REVIEW_LOCALE_LIST));
  assert.ok(reviewHelp("guide").includes(REVIEW_LOCALE_LIST));
  assert.ok(reviewHelp("inspect").includes(REVIEW_LOCALE_LIST));
});

test("format-specific locale choices are checked before reading any artifact or writing output", t => {
  for (const locale of REVIEW_LOCALES.slice(9)) {
    assert.equal(parseReviewArgs(["inspect","absent.json","--locale",locale]).locale,locale);
    assert.equal(parseReviewArgs(["compare","a.json","b.json","--locale",locale,"--format","summary"]).locale,locale);
    assert.equal(parseReviewArgs(["compare","a.json","b.json","--format","summary-md","--locale",locale]).locale,locale);
    if (isHtmlLocale(locale)) assert.equal(parseReviewArgs(["compare","a","b","--format","html","--locale",locale]).locale,locale);
  }
  // Every invalid combination is rejected as usage before file validation.
  const cases = [
    ...REVIEW_LOCALES.slice(9).flatMap(locale => [
      ["inspect","private-unused.json","--locale",locale,"--json","--output","private-unused.out"],
      ["compare","private-unused.json","private-after.json","--locale",locale,"--format","summary-json","--output","private-unused.out"],
    ]),
    ...REVIEW_LOCALES.slice(9).filter(locale=>!HTML_LOCALES.includes(locale)).flatMap(locale => [
      ["compare","private-unused.json","private-after.json","--format","html","--locale",locale,"--output","private-unused.out"],
      ["compare","private-unused.json","private-after.json","--locale",locale,"--format","html","--output","private-unused.out"],
    ]),
    ["compare","private-unused.json","private-after.json","--format","summary","--locale","private-invalid","--output","private-unused.out"]
  ];
  const calls=[];
  const methods=["readFileSync","openSync","statSync","lstatSync","realpathSync","accessSync","existsSync","writeFileSync","mkdirSync"];
  const mocks=methods.map(name=>t.mock.method(fs,name,()=>{calls.push(name);throw new Error("unexpected file operation");}));
  const results=[];
  try {
    for (const argv of cases) {
      let stdout="",stderr="";
      const status=runReview(argv,{stdout:{write(value){stdout+=value;}},stderr:{write(value){stderr+=value;}}});
      results.push({status,stdout,stderr,argv});
    }
  } finally {
    for (const mock of mocks) mock.mock.restore();
  }
  assert.deepEqual(calls,[]);
  for (const result of results) {
    assert.equal(result.status,2,result.stderr);
    assert.equal(result.stdout,"");
    assert.match(result.stderr,/locale/i);
    assert.doesNotMatch(result.stderr,/private-unused|private-after|private-invalid/);
  }
});
