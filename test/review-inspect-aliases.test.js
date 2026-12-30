import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";

const cli=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));

test("inspect accepts the same presentation aliases as compare without changing saved evidence", t=>{
  const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-inspect-alias-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,"project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,"README.md"),"# Local fixture\n");
  const run=(...args)=>{
    const result=spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:"utf8",timeout:20000});
    assert.ifError(result.error);
    assert.equal(result.signal,null);
    return result;
  };
  assert.match(run("inspect","--help").stdout,/Format aliases: terminal = text; md = markdown/);
  for(const exit of [0,4]){
    if(exit===4){
      fs.writeFileSync(path.join(project,"other.md"),"Fixture note\n");
      fs.writeFileSync(path.join(project,"veyrost.config.json"),'{"maxFiles":1}');
    }
    const snapshot=path.join(root,"snapshot-"+exit+".json");
    assert.equal(run("snapshot",project,"--output",snapshot).status,exit);
    const original=fs.readFileSync(snapshot);
    for(const [alias,canonical] of [["terminal","text"],["md","markdown"]]){
      for(const locale of ["en","tg"]){
        const standard=run("inspect",snapshot,"--format",canonical,"--locale",locale);
        const equivalent=run("inspect",snapshot,"--format="+alias,"--locale",locale);
        assert.equal(standard.status,exit,standard.stderr);
        assert.equal(equivalent.status,exit,equivalent.stderr);
        assert.equal(equivalent.stdout,standard.stdout);
        assert.equal(equivalent.stderr,"");
        const file=path.join(root,exit+"-"+alias+"-"+locale+".txt");
        const saved=run("inspect",snapshot,"--format",alias,"--locale",locale,"--output",file,"--quiet-save");
        assert.equal(saved.status,exit,saved.stderr);
        assert.equal(saved.stdout,"");
        assert.equal(saved.stderr,"");
        assert.equal(fs.readFileSync(file,"utf8"),standard.stdout);
      }
      const duplicate=run("inspect",snapshot,"--format",alias,"--format",canonical);
      assert.equal(duplicate.status,2);
      assert.equal(duplicate.stdout,"");
      assert.match(duplicate.stderr,/more than once/);
    }
    assert.deepEqual(fs.readFileSync(snapshot),original);
  }
});
