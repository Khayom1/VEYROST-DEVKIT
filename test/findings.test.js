import test from "node:test";
import assert from "node:assert/strict";
import { createFinding, deduplicateFindings, countBySeverity } from "../src/findings.js";
test("requires stable identifiers and supported severities",()=>{
  assert.throws(()=>createFinding({title:"x",message:"y"}),/required/);
  assert.throws(()=>createFinding({ruleId:"X",title:"x",message:"y",severity:"urgent"}),/Unsupported/);
});
test("deduplicates identical findings without removing distinct locations",()=>{
  const a=createFinding({ruleId:"X1",title:"Issue",message:"Found",severity:"low",file:"a.js",line:2});
  const b=createFinding({ruleId:"X1",title:"Issue",message:"Found",severity:"low",file:"a.js",line:2});
  const c=createFinding({ruleId:"X1",title:"Issue",message:"Found",severity:"low",file:"b.js",line:2});
  assert.equal(deduplicateFindings([a,b,c]).length,2);
});
test("counts findings by severity",()=>{
  const one=createFinding({ruleId:"X",title:"x",message:"y",severity:"high"});
  assert.equal(countBySeverity([one]).high,1);
});

test("material identities ignore line and severity changes but detect changed credentials",()=>{
  const fields={ruleId:"SECRET002",title:"Credential",message:"Review",file:"config.js"};
  const first=createFinding({...fields,line:2,severity:"low",material:"first"});
  const shifted=createFinding({...fields,line:50,severity:"high",material:"first"});
  const replaced=createFinding({...fields,line:2,severity:"low",material:"second"});
  assert.match(first.fingerprint,/^[a-f0-9]{64}$/);
  assert.equal(first.fingerprint,shifted.fingerprint);
  assert.notEqual(first.fingerprint,replaced.fingerprint);
  assert.equal(deduplicateFindings([first,shifted,first]).length,3);
  assert.equal(JSON.stringify(first).includes("first"),false);
  assert.equal(Object.keys(first).includes("material"),false);
  assert.throws(()=>createFinding({...fields,fingerprint:"not-a-hash"}),/fingerprint/);
});
