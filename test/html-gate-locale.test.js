import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { safeHtml } from "../src/review-render.js";

const cli=fileURLToPath(new URL("../src/review-cli.js",import.meta.url));
const codes=["critical","high","medium","low","info","none"];
const labels={
 en:codes,
 tg:["буҳронӣ","баланд","миёна","паст","маълумотӣ","ғайрифаъол"],
 ru:["критический","высокий","средний","низкий","информационный","отключён"],
 uz:["o‘ta jiddiy","yuqori","o‘rtacha","past","axborot","o‘chirilgan"],
 tr:["kritik","yüksek","orta","düşük","bilgi","devre dışı"],
 es:["crítico","alto","medio","bajo","informativo","desactivado"],
 fr:["critique","élevé","moyen","faible","informatif","désactivé"],
 de:["kritisch","hoch","mittel","niedrig","informativ","deaktiviert"],
 pt:["crítico","alto","médio","baixo","informativo","desativado"],
 it:["critica","alta","media","bassa","informativa","disattivata"],
 id:["kritis","tinggi","sedang","rendah","informasi","nonaktif"],
 az:["kritik","yüksək","orta","aşağı","məlumat","söndürülüb"],
 zh:["严重","高","中","低","信息","已禁用"],
 hi:["अत्यंत गंभीर","उच्च","मध्यम","निम्न","सूचनात्मक","अक्षम"],
 ja:["重大","高","中","低","情報","無効"]
};
const disabled={en:"Finding threshold is disabled",tg:"Ҳадди натиҷаҳо ғайрифаъол",ru:"Порог замечаний отключён",uz:"Holatlar chegarasi o‘chirilgan",tr:"Bulgu eşiği devre dışı",es:"El umbral de hallazgos está desactivado",fr:"Le seuil des constats est désactivé",de:"Der Schwellenwert für Feststellungen ist deaktiviert",pt:"O limiar de constatações está desativado",it:"La soglia dei rilievi è disattivata",id:"Ambang temuan dinonaktifkan",az:"Aşkarlanan hallar üçün hədd söndürülüb",zh:"发现项阈值已禁用",hi:"निष्कर्षों की सीमा अक्षम है",ja:"指摘事項のしきい値は無効です"};

test("localized comparison HTML explains the unchanged finding threshold and preserves canonical codes", (t)=>{
 const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"devkit-gate-locale-"));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const project=path.join(root,"project"), before=path.join(root,"before.json"), after=path.join(root,"after.json"), partial=path.join(root,"partial.json"), config=path.join(root,"budget.json");
 fs.mkdirSync(project);
 fs.writeFileSync(path.join(project,"README.md"),"# Garden notes\nThis project keeps a small log of plants and garden tasks throughout the year.\n## Installation\nDownload the notes, open them in any plain text editor, and keep them offline.\n## Usage\nWrite the date and describe what changed near the path.\n## License\nSee the license file for reuse terms.\n");
 fs.writeFileSync(config,JSON.stringify({maxFileBytes:1024}));
 const run=(status,...args)=>{const result=spawnSync(process.execPath,[cli,...args],{encoding:"utf8",timeout:10000});assert.ifError(result.error);assert.equal(result.status,status,result.stderr||result.stdout);return result.stdout;};
 run(0,"snapshot",project,"--config",config,"--output",before);
 fs.writeFileSync(path.join(project,"README.md"),"# Garden notes\n## Installation\n## Usage\n## License\n");
 run(0,"snapshot",project,"--config",config,"--output",after);
 fs.writeFileSync(path.join(project,"notes.md"),"Ordinary garden notes.\n".repeat(100));
 run(4,"snapshot",project,"--config",config,"--output",partial);
 const originals=[before,after,partial].map(file=>fs.readFileSync(file));
 const readGate=(status,b,a,code,format,locale)=>run(status,"compare",b,a,"--fail-on",code,"--format",format,...(locale?["--locale",locale]:[]));
 for (const [i,code] of codes.entries()){
   const expected=code==="low"||code==="info"?1:0;
   const json=JSON.parse(readGate(expected,before,after,code,"json"));
   assert.equal(json.gate.threshold,code);assert.equal(json.counts.introduced,1);
   const finding=json.introduced[0];assert.equal(finding.location.file,"README.md");
   for(const [locale,translated] of Object.entries(labels)){
     const html=readGate(expected,before,after,code,"html",locale);
     const status=html.match(/<p class="status">([^<]*)<\/p><p>([^<]*)<\/p>/);
     assert.ok(status,locale+" comparison displays status and exit information");
     const label=locale==="en"?code:translated[i]+" ("+code+")";
     assert.ok(status[2].includes(safeHtml(label)),locale+" localizes threshold "+code+" while retaining its CLI code");
     if(code==="none")assert.ok(status[1].includes(safeHtml(disabled[locale])),locale+" explains that none disables the finding threshold");
     else assert.ok(status[1].includes(safeHtml(label)),locale+" uses the same threshold label in the decision");
     assert.ok(html.includes(safeHtml(finding.message)));assert.ok(html.includes(safeHtml(finding.location.file)));
     if(locale==="en"){
       const expectedDecision=code==="none"?"Finding threshold is disabled (none). Existing debt remains visible. Completeness and compatibility still apply.":(expected?"Introduced or worsened findings meet the ":"No introduced or worsened findings meet the ")+code+" threshold."+(expected?"":" Existing debt remains visible.");
       assert.equal(status[1],expectedDecision);assert.equal(status[2],"Exit "+expected+" · threshold "+code);
     }
   }
 }
 for(const [locale,translated] of Object.entries(labels)){
   const html=readGate(4,before,partial,"none","html",locale);
   const status=html.match(/<p class="status">([^<]*)<\/p><p>([^<]*)<\/p>/);
   assert.ok(status[2].includes(safeHtml(locale==="en"?"none":translated[5]+" (none)")));
   assert.ok(!status[1].includes(safeHtml(disabled[locale])),"incomplete status must stay provisional instead of suggesting a bypass");
   assert.ok(html.includes("AFTER_INCOMPLETE"));
 }
 assert.deepEqual([before,after,partial].map(file=>fs.readFileSync(file)),originals);
});
