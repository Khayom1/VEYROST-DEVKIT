import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeRepository } from "../src/engine.js";
import { inspectRepository, walkFiles } from "../src/scanner.js";
import { readBoundedText } from "../src/fs-safe.js";
import { loadConfig, validateConfig } from "../src/config.js";
import { createCoverage, addCoverageIssue, isPortablePath } from "../src/coverage.js";
import { getExitCode, EXIT_CODES } from "../src/exit-codes.js";
import { scanSecretText } from "../src/rules/secrets.js";

function fixture(files, run) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-coverage-"));
  try {
    for(const [file,content] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});
      fs.writeFileSync(path.join(root,file),content);
    }
    return run(root);
  } finally {fs.rmSync(root,{recursive:true,force:true});}
}
const token=(letter="A")=>["ghp_",letter.repeat(32)].join("");
const hasIssue=(scan,code)=>scan.coverage.issues.some((issue)=>issue.code===code);

test("coverage describes a complete declared scope and separates policy exclusions",()=>{
  fixture({"main.js":"const value=1;","asset.bin":Buffer.from([0,1]),"node_modules/pkg/index.js":token(),"vendor/no.js":token()},root=>{
    const scan=inspectRepository(root,{ignorePatterns:["vendor/"]});
    assert.equal(scan.coverage.complete,true);
    assert.equal(scan.coverage.counts.filesDiscovered,2);
    assert.equal(scan.coverage.counts.filesRead,1);
    assert.equal(scan.coverage.counts.bytesRead,14);
    assert.equal(scan.coverage.counts.excludedEntries,2);
    assert.equal(scan.coverage.counts.unsupportedFiles,1);
    assert.equal(scan.secrets.length,0);
    assert.equal(scan.coverage.issues.length,0);
    assert.match(scan.coverage.policyFingerprint,/^[a-f0-9]{64}$/);
  });
});
test("per-file, total-byte, file, directory, entry and depth limits are explicit",()=>{
  fixture({"a.js":"abcd","b.js":"efgh","nested/c.js":"ijkl"},root=>{
    for(const [config,code] of [
      [{maxFileBytes:1},"MAX_FILE_BYTES"],[{maxTotalBytes:1},"MAX_TOTAL_BYTES"],
      [{maxFiles:1},"MAX_FILES"],[{maxDirectories:1},"MAX_DIRECTORIES"],
      [{maxEntries:1},"MAX_ENTRIES"],[{maxDepth:0},"MAX_DEPTH"]
    ]) {
      const scan=inspectRepository(root,config);
      assert.equal(scan.coverage.complete,false,code);
      assert.ok(hasIssue(scan,code),code);
      assert.ok(scan.coverage.counts.filesDiscovered<=scan.coverage.limits.maxFiles);
      assert.ok(scan.coverage.counts.filesRead<=scan.coverage.counts.filesDiscovered);
      assert.ok(scan.coverage.counts.bytesRead<=scan.coverage.limits.maxTotalBytes);
      assert.ok(scan.coverage.counts.entriesVisited<=scan.coverage.limits.maxEntries);
      assert.ok(scan.coverage.counts.directoriesVisited<=scan.coverage.limits.maxDirectories);
      const report=analyzeRepository(root,{...config,failOn:"none"});
      assert.equal(getExitCode(report,false,"none"),EXIT_CODES.INCOMPLETE);
    }
  });
});
test("exact file and byte limits do not falsely claim truncation",()=>{
  fixture({"only.js":"1234"},root=>{
    const scan=inspectRepository(root,{maxFiles:1,maxFileBytes:4,maxTotalBytes:4,maxEntries:1,maxDirectories:1,maxDepth:0});
    assert.equal(scan.coverage.complete,true);
    assert.equal(scan.coverage.counts.bytesRead,4);
    assert.equal(walkFiles(root,{maxFiles:1}).coverage.complete,true);
  });
});
test("selected binary and invalid UTF-8 text cannot produce a clean result",()=>{
  fixture({"binary.js":Buffer.from([65,0,66]),"broken.env":Buffer.from([0xc3,0x28])},root=>{
    const scan=inspectRepository(root);
    assert.ok(hasIssue(scan,"BINARY_FILE"));
    assert.ok(hasIssue(scan,"INVALID_UTF8"));
    assert.equal(scan.coverage.counts.binaryFiles,1);
    assert.equal(scan.coverage.counts.failedReads,2);
    assert.equal(scan.coverage.counts.filesRead,2);
    assert.equal(scan.coverage.counts.bytesRead,5);
  });
});
test("bare and suffixed env files are included, and explicit ignore policy is respected",()=>{
  fixture({".env":token(),".env.production":token("B"),".env.local":token("C")},root=>{
    const all=inspectRepository(root);
    assert.equal(all.secretFindings.flat().length,3);
    const excluded=inspectRepository(root,{ignorePatterns:[".env*"]});
    assert.equal(excluded.coverage.complete,true);
    assert.equal(excluded.coverage.counts.excludedEntries,3);
    assert.equal(excluded.secretFindings.flat().length,0);
    assert.notEqual(all.coverage.policyFingerprint,excluded.coverage.policyFingerprint);
  });
});
test("root ignore is a bounded policy input even when it excludes itself",()=>{
  fixture({".gitignore":".gitignore\n.env*\n",".env.production":token(),"main.js":"ok"},root=>{
    const scan=inspectRepository(root);
    assert.equal(scan.coverage.complete,true);
    assert.ok(scan.files.includes(".gitignore"));
    assert.equal(scan.coverage.counts.filesRead,2);
    assert.equal(scan.secretFindings.flat().length,0);
    const limited=inspectRepository(root,{maxFileBytes:2});
    assert.ok(hasIssue(limited,"MAX_FILE_BYTES"));
    assert.equal(limited.coverage.complete,false);
  });
});
test("overlong or excessive ignore policies fail closed with bounded issues",()=>{
  fixture({".gitignore":"x".repeat(1025),"main.js":"ok"},root=>{
    assert.ok(hasIssue(inspectRepository(root),"INVALID_IGNORE_FILE"));
  });
  const coverage=createCoverage(validateConfig({maxIssues:1}));
  addCoverageIssue(coverage,"READ_ERROR","one.js");
  addCoverageIssue(coverage,"READ_ERROR","two.js");
  assert.deepEqual(coverage.issues,[{code:"MAX_ISSUES",path:"."}]);
  assert.equal(coverage.complete,false);
});
test("cumulative hostile ignore matching stops at the fixed work guard",()=>{
  const lines=Array.from({length:100},(_,index)=>"*a".repeat(40)+"X"+index).join("\n");
  fixture({".gitignore":lines,...Object.fromEntries(Array.from({length:20},(_,index)=>["a".repeat(100)+index+".js","ok"]))},root=>{
    const scan=inspectRepository(root);
    assert.ok(hasIssue(scan,"MAX_IGNORE_STEPS"));
    assert.equal(scan.coverage.complete,false);
  });
});
test("directory traversal uses a bounded iterator and closes it on the entry limit",()=>{
  fixture(Object.fromEntries(Array.from({length:20},(_,index)=>["file"+index+".js","ok"])),root=>{
    const originalReadDir=fs.readdirSync;
    const originalOpenDir=fs.opendirSync;
    let reads=0,closed=0;
    fs.readdirSync=()=>{throw new Error("Unbounded directory enumeration is forbidden");};
    fs.opendirSync=(...args)=>{
      const directory=originalOpenDir(...args);
      const read=directory.readSync.bind(directory),close=directory.closeSync.bind(directory);
      directory.readSync=()=>{reads+=1;return read();};
      directory.closeSync=()=>{closed+=1;return close();};
      return directory;
    };
    try {
      const scan=inspectRepository(root,{maxEntries:2});
      assert.ok(hasIssue(scan,"MAX_ENTRIES"));
      assert.ok(reads<=3);
      assert.equal(closed,1);
    } finally {fs.readdirSync=originalReadDir;fs.opendirSync=originalOpenDir;}
  });
});
test("cache reads every admitted file once, including preflight configuration",()=>{
  fixture({
    "veyrost.config.json":JSON.stringify({failOn:"none"}),
    ".gitignore":".env\nnode_modules/\ncoverage/\n",
    "README.md":"# Readme", "LICENSE":"MIT License", "package.json":'{"name":"sample"}',
    ".github/workflows/ci.yml":"on: push\njobs: {}\n", "main.js":"const safe=true;"
  },root=>{
    const original=fs.openSync;
    const opened=new Map();
    fs.openSync=(file,...args)=>{opened.set(String(file),(opened.get(String(file))||0)+1);return original(file,...args);};
    try {
      const config=loadConfig(root);
      const report=analyzeRepository(root,config);
      assert.equal(report.coverage.complete,true);
      assert.equal(report.schemaVersion,2);
      for(const [file,count] of opened) assert.equal(count,1,file);
      assert.equal(opened.size,7);
      assert.equal(report.coverage.counts.filesRead,7);
    } finally {fs.openSync=original;}
  });
});
test("changed config is rejected instead of reusing stale cached text",()=>{
  fixture({"veyrost.config.json":JSON.stringify({failOn:"none"})},root=>{
    const config=loadConfig(root);
    fs.appendFileSync(path.join(root,"veyrost.config.json")," ");
    const report=analyzeRepository(root,config);
    assert.ok(hasIssue(report,"FILE_CHANGED"));
    assert.equal(getExitCode(report,false,"none"),EXIT_CODES.INCOMPLETE);
  });
});
test("read failures close file descriptors and disclose no host error or content",()=>{
  fixture({"main.js":"private fixture"},root=>{
    const open=fs.openSync,read=fs.readSync,close=fs.closeSync;
    const descriptors=new Set();
    fs.openSync=(...args)=>{const fd=open(...args);descriptors.add(fd);return fd;};
    fs.readSync=()=>{throw new Error("sensitive host error");};
    fs.closeSync=(fd)=>{descriptors.delete(fd);return close(fd);};
    try {
      const report=analyzeRepository(root);
      assert.ok(hasIssue(report,"READ_ERROR"));
      assert.equal(descriptors.size,0);
      assert.equal(JSON.stringify(report).includes("sensitive host error"),false);
      assert.equal(JSON.stringify(report).includes("private fixture"),false);
    } finally {fs.openSync=open;fs.readSync=read;fs.closeSync=close;}
  });
});
test("obvious replacement between stat and open is rejected",()=>{
  fixture({"main.js":"old text"},root=>{
    const file=path.join(root,"main.js"),open=fs.openSync;
    let replaced=false;
    fs.openSync=(target,...args)=>{
      if(String(target)===file&&!replaced) {
        replaced=true;
        fs.renameSync(file,path.join(root,"old.bin"));
        fs.writeFileSync(file,"new text");
      }
      return open(target,...args);
    };
    try {
      const result=readBoundedText(root,"main.js");
      assert.equal(result.ok,false);
      assert.equal(result.code,"FILE_CHANGED");
    } finally {fs.openSync=open;}
  });
});
test("a file changed while it is read is rejected after reading",()=>{
  fixture({"main.js":"old text"},root=>{
    const read=fs.readSync;
    let changed=false;
    fs.readSync=(...args)=>{
      const count=read(...args);
      if(!changed){changed=true;fs.appendFileSync(path.join(root,"main.js"),"!");}
      return count;
    };
    try {
      const result=readBoundedText(root,"main.js");
      assert.equal(result.ok,false);
      assert.equal(result.code,"FILE_CHANGED");
    } finally {fs.readSync=read;}
  });
});
test("symlinks are explicit scope exclusions and never yield external content",{skip:process.platform==="win32"},()=>{
  fixture({"target.js":"safe"},root=>{
    fs.symlinkSync(path.join(root,"target.js"),path.join(root,"alias.js"));
    const scan=inspectRepository(root);
    assert.equal(scan.coverage.complete,true);
    assert.equal(scan.coverage.counts.symlinksSkipped,1);
    assert.equal(scan.coverage.counts.filesRead,1);
  });
});
test("invalid package JSON and missing roots report incomplete coverage",()=>{
  fixture({"package.json":"{bad"},root=>{
    const report=analyzeRepository(root);
    assert.ok(hasIssue(report,"INVALID_PACKAGE_JSON"));
    assert.equal(getExitCode(report),EXIT_CODES.INCOMPLETE);
    assert.ok(hasIssue(inspectRepository(path.join(root,"missing")),"ROOT_ERROR"));
  });
});
test("policy identity binds effective scope but excludes thresholds and resource budgets",()=>{
  fixture({"main.js":"safe",".gitignore":"# comment\n*.log\n"},root=>{
    const first=inspectRepository(root);
    const changedBudget=inspectRepository(root,{maxFiles:9,failOn:"none"});
    const changedScope=inspectRepository(root,{ignorePatterns:["unused/"]});
    assert.equal(first.coverage.policyFingerprint,changedBudget.coverage.policyFingerprint);
    assert.notEqual(first.coverage.policyFingerprint,changedScope.coverage.policyFingerprint);
    fs.writeFileSync(path.join(root,".gitignore"),"# different comment\n*.log\n");
    assert.equal(first.coverage.policyFingerprint,inspectRepository(root).coverage.policyFingerprint);
  });
});
test("material identity preserves duplicate occurrences, detects rotation and ignores line shifts",()=>{
  const first=scanSecretText("file.js",token()+" "+token());
  const shifted=scanSecretText("file.js","\n\n"+token()+" "+token());
  const rotated=scanSecretText("file.js",token("B"));
  assert.equal(first.length,2);
  assert.equal(first[0].fingerprint,first[1].fingerprint);
  assert.equal(first[0].fingerprint,shifted[0].fingerprint);
  assert.notEqual(first[0].fingerprint,rotated[0].fingerprint);
  assert.equal(shifted[0].location.line,3);
  fixture({"main.js":token()+" "+token()},root=>{
    const report=analyzeRepository(root);
    assert.equal(report.findings.filter((finding)=>finding.ruleId==="SECRET002").length,2);
    assert.equal(JSON.stringify(report).includes(token()),false);
    assert.equal(JSON.stringify(report).includes(token().slice(0,8)),false);
    assert.equal(JSON.stringify(inspectRepository(root).secrets).includes("sample"),false);
  });
});
test("private key identity hashes the bounded block rather than only its header",()=>{
  const header=["-----BEGIN","PRIVATE KEY-----"].join(" ");
  const footer=["-----END","PRIVATE KEY-----"].join(" ");
  const first=scanSecretText("key.env",header+"\nQUFBQQ==\n"+footer);
  const wrapped=scanSecretText("key.env","\n"+header+"\nQUFB\nQQ==\n"+footer);
  const rotated=scanSecretText("key.env",header+"\nQkJCQg==\n"+footer);
  assert.equal(first[0].fingerprint,wrapped[0].fingerprint);
  assert.notEqual(first[0].fingerprint,rotated[0].fingerprint);
  assert.equal(JSON.stringify(first).includes("QUFB"),false);
});
test("findings are bounded without hiding the resulting incompleteness",()=>{
  const content=Array.from({length:40},()=>token()).join("\n");
  fixture({"many.js":content},root=>{
    const scan=inspectRepository(root,{maxFindings:3});
    assert.equal(scan.secretFindings.flat().length,3);
    assert.ok(hasIssue(scan,"MAX_FINDINGS"));
    const report=analyzeRepository(root,{maxFindings:3});
    assert.equal(report.findings.length,3);
    assert.equal(report.coverage.counts.findings,3);
    assert.equal(report.checks.flatMap((check)=>check.findings).length,3);
    assert.equal(getExitCode(report,false,"none"),EXIT_CODES.INCOMPLETE);
  });
  const matches=scanSecretText("lines.js",Array.from({length:1000},()=>token()).join("\n"));
  assert.equal(matches.length,1000);
  assert.equal(matches[999].location.line,1000);
  assert.equal(matches.complete,true);
});
test("portable paths reject traversal, absolute forms and control characters",()=>{
  for(const file of ["/absolute","../outside","a/../b","C:/drive","a\\b","a\nb","./file","a//b"]) assert.equal(isPortablePath(file),false,file);
  assert.equal(isPortablePath("src/файл.js"),true);
});

test("a replaced root cannot redirect traversal into another directory",{skip:process.platform==="win32"},()=>{
  fixture({"inside.js":"safe"},root=>{
    const outside=fs.mkdtempSync(path.join(os.tmpdir(),"veyrost-outside-"));
    const moved=root+"-moved";
    fs.writeFileSync(path.join(outside,"outside.js"),token());
    const openDir=fs.opendirSync,read=fs.readSync;
    let swapped=false,readCalls=0,entriesRead=0;
    fs.opendirSync=(target,...args)=>{
      if(String(target)===root&&!swapped) {
        swapped=true;
        fs.renameSync(root,moved);
        fs.symlinkSync(outside,root,"dir");
      }
      const directory=openDir(target,...args);
      const next=directory.readSync.bind(directory);
      directory.readSync=()=>{entriesRead+=1;return next();};
      return directory;
    };
    fs.readSync=(...args)=>{readCalls+=1;return read(...args);};
    try {
      const scan=inspectRepository(root);
      assert.equal(scan.coverage.complete,false);
      assert.equal(scan.secrets.length,0);
      assert.equal(readCalls,0);
      assert.equal(entriesRead,0);
      assert.ok(hasIssue(scan,"DIRECTORY_CHANGED")||hasIssue(scan,"FILE_CHANGED"));
    } finally {
      fs.opendirSync=openDir;fs.readSync=read;
      if(swapped){fs.unlinkSync(root);fs.renameSync(moved,root);}
      fs.rmSync(outside,{recursive:true,force:true});
    }
  });
});

test("C1 and bidi filenames produce explicit incomplete portable-path evidence",()=>{
  fixture({["bad"+String.fromCharCode(0x0085)+".js"]:token(),["bad"+String.fromCharCode(0x202e)+".js"]:token()},root=>{
    const report=analyzeRepository(root);
    assert.equal(report.coverage.complete,false);
    assert.deepEqual(report.coverage.issues,[{code:"UNSUPPORTED_PATH",path:"."}]);
    assert.equal(report.coverage.counts.filesRead,0);
    assert.equal(getExitCode(report,false,"none"),EXIT_CODES.INCOMPLETE);
  });
});
test("private-key headers do not hide later independent credential occurrences",()=>{
  const header=["-----BEGIN","PRIVATE KEY-----"].join(" ");
  const footer=["-----END","PRIVATE KEY-----"].join(" ");
  const aws=["AKIA","A".repeat(16)].join("");
  const incomplete=scanSecretText("mixed.env",header+"\n"+token()+"\n"+aws);
  assert.deepEqual(incomplete.map((finding)=>finding.ruleId),["SECRET001","SECRET002","SECRET003"]);
  const repeated=scanSecretText("mixed.env",header+"\n"+token()+"\n"+header+"\n"+token()+"\n"+footer);
  assert.equal(repeated.filter((finding)=>finding.ruleId==="SECRET001").length,2);
  assert.equal(repeated.filter((finding)=>finding.ruleId==="SECRET002").length,2);
  const many=scanSecretText("nested.env",Array.from({length:1000},()=>header).join("\n"));
  assert.equal(many.length,1000);
  assert.equal(many[999].location.line,1000);
  assert.equal(many.complete,true);
});
test("a capped report retains the highest severity findings before low hygiene debt",()=>{
  fixture({"main.js":token()},root=>{
    const report=analyzeRepository(root,{maxFindings:1});
    assert.equal(report.findings.length,1);
    assert.equal(report.findings[0].ruleId,"SECRET002");
    assert.equal(report.summary.severity.high,1);
    assert.ok(hasIssue(report,"MAX_FINDINGS"));
    assert.equal(getExitCode(report,false,"none"),EXIT_CODES.INCOMPLETE);
  });
});
