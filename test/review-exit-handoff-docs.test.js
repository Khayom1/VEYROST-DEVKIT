import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));
const fixtures=path.join(root,"test","fixtures","review-docs");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
const document=read("docs/exit-status-handoff.md");
const locales=["en","tg","ru","uz","tr","es","fr","de","pt","it","id","az","zh","hi","ja"];
const selected=process.env.VEYROST_HANDOFF_TEST_REVIEW_BIN;
const executable=selected||process.execPath;
const moduleArgs=selected?[]:[path.join(root,"src","review-cli.js")];
if(selected) assert.ok(path.isAbsolute(selected),"supply an absolute local installed launcher");

// These fixed known local-only commands are checked against the guide, not
// loaded from Markdown and executed. No snapshot creation or scan is needed.
const common=["compare","before.json","after.json","--fail-on","medium","--format","summary"];
const ordinaryBlock=[
  "review_exit=0",
  "veyrost-review "+common.join(" ")+" --output review-posix.txt || review_exit=$?",
  'printf \'Review exit: %s\\n\' "$review_exit"',
].join("\n");
const quietBlock=[
  "review_exit=0",
  "veyrost-review "+common.join(" ")+" --output review-quiet.txt --quiet-save || review_exit=$?",
  'printf \'Review exit: %s\\n\' "$review_exit"',
].join("\n");
const psBlock=[
  "veyrost-review.cmd "+common.join(" ")+" --output review-powershell.txt",
  "$reviewExit = $LASTEXITCODE",
  'Write-Host "Review exit: $reviewExit"',
].join("\n");

test("local exit-status handoff documentation keeps exact safe examples and 15 language links",()=>{
  const fences=type=>[...document.matchAll(new RegExp("```"+type+"\\n([\\s\\S]*?)\\n```","g"))].map(m=>m[1]);
  assert.deepEqual(fences("sh"),[
    ordinaryBlock,"veyrost-review compare --help",quietBlock,
    "node --test test/review-exit-handoff-docs.test.js\nnode scripts/package-stored-path-smoke.mjs",
  ]);
  assert.deepEqual(fences("powershell"),[psBlock]);
  assert.match(document,/PowerShell terminal \(syntax example, not native-tested\)/);
  assert.match(document,/Only if that help explicitly lists `--quiet-save`/);
  assert.match(document,/a previously determined nonzero outcome is retained/);
  assert.match(document,/That 1 does not by itself prove that findings met the threshold/);
  assert.match(document,/an otherwise successful review returns 2, and an already determined/);
  assert.match(document,/terminal output may be incomplete/);
  assert.match(document,/stale terminal-output handle \(`ESTALE`\)/);
  assert.match(document,/Terminal output storage reported a\s+stale file handle\.` return 2/);
  assert.match(document,/older\s+revisions may report a generic stream error instead/);
  assert.match(document,/Do not append to the possibly partial redirected\s+file or retry blindly/);
  assert.match(document,/Terminal output could not be delivered` \(exit 3 if the/);
  assert.match(document,/again retaining any already determined\s+nonzero status/);
  const reference=read("docs/cli-reference.md");
  assert.match(reference,/unexpected terminal stream errors with exit 3/);
  assert.match(reference,/An already determined\s+nonzero scan or review status is retained/);
  assert.match(reference,/exit-status-handoff\.md#distinguish-a-delivery-failure-from-the-gate-result/);
  assert.match(document,/verify the artifact\s+separately/);
  assert.match(document,/Terminal output destination is not an open writable descriptor/);
  assert.match(document,/Terminal output destination access was denied/);
  assert.match(document,/Do not weaken permissions/);
  assert.match(document,/not a shell redirection failure/);

  const translated=document.split("## Immediate status in your language")[1].split("## Repeat the local evidence check")[0];
  assert.deepEqual([...translated.matchAll(/\(review-languages\.md#([a-z]{2})\)/g)].map(m=>m[1]),locales);
  for(const line of translated.split("\n").filter(line=>line.startsWith("| ["))){
    for(const item of ["`review_exit`","`$reviewExit`","`$LASTEXITCODE`","`--quiet-save`"])assert.ok(line.includes(item),line);
  }
  for(const [filename,link] of [
    ["README.md","docs/exit-status-handoff.md"],
    ["docs/report-selection.md","exit-status-handoff.md"],
    ["docs/start-here.md","exit-status-handoff.md"]
  ])assert.ok(read(filename).includes("]("+link+")"));
  for(const match of document.matchAll(/\]\(([^)]+)\)/g)){
    const [relative,anchor]=match[1].split("#");
    const file=path.resolve(root,"docs",relative||"exit-status-handoff.md");
    assert.ok(fs.existsSync(file),match[1]);
    if(anchor&&file.endsWith(".md")){
      const headings=[...fs.readFileSync(file,"utf8").matchAll(/^#+ (.+)$/gm)]
        .map(m=>m[1].toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu,"").replaceAll(" ","-"));
      assert.ok(headings.includes(anchor),match[1]);
    }
  }
  const start=JSON.parse(read("test/fixtures/review-docs/handoff-start.json")).report;
  const regressed=JSON.parse(read("test/fixtures/review-docs/handoff-regression.json")).report;
  assert.deepEqual(start.findings,[]);
  assert.equal(regressed.findings.length,1);
  assert.equal(regressed.findings[0].ruleId,"TEST001");
  assert.equal(regressed.findings[0].location,null);
  assert.ok(start.coverage.complete&&regressed.coverage.complete);
});

function setup(t,before,after){
  const folder=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"veyrost-local-handoff-"));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  const inputs=before?["before.json"]:[];
  if(before)fs.copyFileSync(path.join(fixtures,before),path.join(folder,"before.json"));
  if(after){
    fs.copyFileSync(path.join(fixtures,after),path.join(folder,"after.json"));
    inputs.push("after.json");
  }
  const originals=inputs.map(name=>fs.readFileSync(path.join(folder,name)));
  const guard=path.join(folder,"local-only.cjs");
  fs.writeFileSync(guard,[
    'const fail=()=>{throw new Error("No network in docs handoff fixture");};',
    'require("node:net").Socket.prototype.connect=fail;',
    'for(const name of ["lookup","resolve","resolve4","resolve6","reverse"]){',
    '  require("node:dns")[name]=fail; require("node:dns").promises[name]=fail;',
    '}',
    'require("node:dgram").createSocket=fail;',
    'globalThis.fetch=fail;',
  ].join("\n"));
  const env={...process.env,NODE_OPTIONS:[process.env.NODE_OPTIONS,"--require="+JSON.stringify(guard)].filter(Boolean).join(" "),
    VEYROST_DOCS_EXECUTABLE:executable,VEYROST_DOCS_MODULE:moduleArgs[0]||""};
  const invoke=(command,args,code)=>{
    const result=spawnSync(command,args,{cwd:folder,env,encoding:"utf8",timeout:20000});
    assert.ifError(result.error);
    assert.equal(result.signal,null);
    assert.equal(result.status,code,result.stderr||result.stdout);
    return result;
  };
  const run=(args,code)=>invoke(executable,[...moduleArgs,...args],code);
  const shell=(block,code)=>{
    // The added exit statement runs only inside this disposable child, so
    // the test checks actual propagation under bash -e, not just a print.
    const wrapper='veyrost-review() { if [ -n "$VEYROST_DOCS_MODULE" ]; then "$VEYROST_DOCS_EXECUTABLE" "$VEYROST_DOCS_MODULE" "$@"; else "$VEYROST_DOCS_EXECUTABLE" "$@"; fi; }\n';
    return invoke("bash",["-e","-c",wrapper+block+'\nexit "$review_exit"'],code);
  };
  const help=run(["compare","--help"],0);
  assert.equal(help.stderr,"");
  const supportsQuiet=help.stdout.includes("--quiet-save");
  const unchanged=()=>{
    for(const [index,name] of inputs.entries())assert.deepEqual(fs.readFileSync(path.join(folder,name)),originals[index]);
  };
  return {folder,run,shell,supportsQuiet,unchanged};
}
const scenarios=[
  [0,"handoff-start.json","handoff-start.json","pass"],
  [1,"handoff-start.json","handoff-regression.json","fail"],
  [4,"before.json","incomplete.json","incomplete"],
];

test("actual local saved-artifact outcomes, file bytes and conditional quiet feature retain their exit",t=>{
  for(const [code,before,after,status] of scenarios){
    const {folder,run,supportsQuiet,unchanged}=setup(t,before,after);
    const plain=run(common,code);
    assert.equal(plain.stderr,"");
    const machine=run(common.slice(0,-1).concat("summary-json"),code);
    const json=JSON.parse(machine.stdout);
    assert.equal(json.exitCode,code);
    assert.equal(json.status,status);
    const saved=["--output","review-posix.txt"];
    const normal=run([...common,...saved],code);
    assert.equal(normal.stderr,"");
    assert.equal(fs.readFileSync(path.join(folder,"review-posix.txt"),"utf8"),plain.stdout);
    const blocked=run([...common,...saved],2);
    assert.equal(blocked.stdout,"");
    assert.match(blocked.stderr,/never overwritten/i);
    assert.equal(fs.readFileSync(path.join(folder,"review-posix.txt"),"utf8"),plain.stdout);
    const quiet=["--output","review-quiet.txt","--quiet-save"];
    if(supportsQuiet){
      const result=run([...common,...quiet],code);
      assert.equal(result.stderr,"");
      assert.equal(result.stdout,"");
      assert.equal(fs.readFileSync(path.join(folder,"review-quiet.txt"),"utf8"),plain.stdout);
    }else{
      const refused=run([...common,...quiet],2);
      assert.equal(refused.stdout,"");
      assert.ok(refused.stderr);
      assert.ok(!fs.existsSync(path.join(folder,"review-quiet.txt")));
    }
    unchanged();
  }
  const missing=setup(t,"before.json",null);
  const failed=missing.run([...common,"--output","review-posix.txt"],2);
  assert.equal(failed.stdout,"");
  assert.ok(failed.stderr);
  assert.ok(!fs.existsSync(path.join(missing.folder,"review-posix.txt")));
  missing.unchanged();
});

const bashAvailable=process.platform!=="win32" && spawnSync("bash",["--version"],{encoding:"utf8"}).status===0;
test("POSIX handoff retains 0/1/4 and input/output errors through bash -e",{
  skip:!bashAvailable&&"native POSIX Bash is required for this shell-specific test"
},t=>{
  for(const [code,before,after] of scenarios){
    const fixture=setup(t,before,after),{folder,run,shell,supportsQuiet,unchanged}=fixture;
    const body=run(common,code).stdout;
    const result=shell(ordinaryBlock,code);
    assert.ok(result.stdout.endsWith("Review exit: "+code+"\n"));
    assert.equal(result.stderr,"");
    assert.equal(fs.readFileSync(path.join(folder,"review-posix.txt"),"utf8"),body);
    const refused=shell(ordinaryBlock,2);
    assert.equal(refused.stdout,"Review exit: 2\n");
    assert.match(refused.stderr,/never overwritten/i);
    assert.equal(fs.readFileSync(path.join(folder,"review-posix.txt"),"utf8"),body);
    if(supportsQuiet){
      const quiet=shell(quietBlock,code);
      assert.equal(quiet.stdout,"Review exit: "+code+"\n");
      assert.equal(quiet.stderr,"");
      assert.equal(fs.readFileSync(path.join(folder,"review-quiet.txt"),"utf8"),body);
    }
    unchanged();
  }
  const missing=setup(t,"before.json",null);
  const result=missing.shell(ordinaryBlock,2);
  assert.equal(result.stdout,"Review exit: 2\n");
  assert.ok(result.stderr);
  assert.ok(!fs.existsSync(path.join(missing.folder,"review-posix.txt")));
  missing.unchanged();
});


// Invoke only fixed local fixture comparisons. Deliberately inject an
// asynchronous stream failure after the artifact has been written, without
// changing real descriptor permissions, opening a network or altering input.
test("documented destination access errors retain saved artifact and native gate evidence",t=>{
  const handler=path.join(root,"src","cli-streams.js");
  const actual=fs.existsSync(handler)?fs.readFileSync(handler,"utf8"):"";
  const version=process.env.VEYROST_STREAM_DOCS_EXPECT ||
    (!actual?"legacy":actual.includes('"EBADF"')?"specific":"generic");
  assert.ok(["legacy","generic","specific"].includes(version));
  const review=path.join(root,"src","review-cli.js");
  const wrapper=[
    'import {pathToFileURL} from "node:url";',
    'const failure=process.env.FIXTURE_OUTPUT_ERROR;',
    'process.stdout.write=()=>{queueMicrotask(()=>process.stdout.emit("error",',
    'Object.assign(new Error("synthetic-private-output"),{code:failure})));return false;};',
    'await import(pathToFileURL(process.argv[1]));',
  ].join("\n");
  for(const [gate,before,after] of scenarios){
    const {folder,run,unchanged}=setup(t,before,after);
    const expected=run(common,gate).stdout;
    for(const [error,message] of [
      ["EBADF","Terminal output destination is not an open writable descriptor."],
      ["EACCES","Terminal output destination access was denied."],
      ["EPERM","Terminal output destination access was denied."],
    ]){
      const name="report-"+error+".txt";
      const result=spawnSync(process.execPath,["--input-type=module","-e",wrapper,"--",
        review,...common,"--output",name],{
          cwd:folder,env:{...process.env,FIXTURE_OUTPUT_ERROR:error,
            NODE_OPTIONS:"--require="+JSON.stringify(path.join(folder,"local-only.cjs"))},
          encoding:"utf8",timeout:20000
        });
      assert.ifError(result.error);
      assert.equal(result.signal,null);
      assert.equal(result.stdout,"");
      if(version==="legacy"){
        assert.notEqual(result.status,0);
        assert.ok(result.stderr);
      }else{
        const diagnostic=version==="specific"?message:"Terminal output could not be delivered.";
        assert.equal(result.status,gate||(version==="specific"?2:3));
        assert.equal(result.stderr,"VEYROST REVIEW: "+diagnostic+" Check the output destination.\n");
      }
      assert.equal(fs.readFileSync(path.join(folder,name),"utf8"),expected);
      assert.ok(!fs.readdirSync(folder).some(name=>name.startsWith(".veyrost-")));
      unchanged();
    }
  }
});
