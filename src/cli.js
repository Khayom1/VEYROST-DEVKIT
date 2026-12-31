#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "./args.js";
import { TOOL_VERSION } from "./constants.js";
import { describeTargetStatError } from "./target-diagnostic.js";
import { analyzeRepository } from "./engine.js";
import { loadConfig, describeConfigError } from "./config.js";
import { formatTerminal } from "./report.js";
import { renderMarkdown } from "./markdown-report.js";
import { renderHtml } from "./html-report.js";
import { renderSvg } from "./svg-report.js";
import { renderBadge } from "./badge.js";
import { writeOutput, validateOutputPath, validateOutputSize, OutputError } from "./output.js";
import { getExitCode, EXIT_CODES } from "./exit-codes.js";
import { renderHelp } from "./cli-help.js";
import { safeTerminal } from "./review-render.js";
import { installCliStreamHandlers, writeCliResult, writeCliDiagnostic } from "./cli-streams.js";
class UsageError extends Error {}
installCliStreamHandlers("VEYROST-DEVKIT");
function render(report, format, locale) {
  if (format==="json") return JSON.stringify(report,null,2) + "\n";
  if (format==="markdown" || format==="md") return renderMarkdown(report);
  if (format==="html") return renderHtml(report, locale);
  if (format==="svg") return renderSvg(report);
  if (format==="badge") return renderBadge(report.summary.score,report.summary.grade,report.coverage);
  return formatTerminal(report);
}
try {
  let options;
  try { options=parseArgs(process.argv.slice(2)); }
  catch (error) { throw new UsageError(error.message); }
  if (options.version) process.exitCode=writeCliResult(process,"VEYROST-DEVKIT",EXIT_CODES.OK,TOOL_VERSION + "\n");
  else if (options.help) process.exitCode=writeCliResult(process,"VEYROST-DEVKIT",EXIT_CODES.OK,renderHelp()+"\n");
  else {
    if (options.target === "") throw new UsageError("Target directory cannot be empty. Omit it or use .");
    const root=path.resolve(options.target);
    let stat;
    try { stat=fs.statSync(root); } catch (error) { throw new UsageError(describeTargetStatError(error)); }
    if (!stat.isDirectory()) throw new UsageError("Target must be a directory.");
    if (options.output) validateOutputPath(options.output,{forbiddenRoots:[root]});
    let config;
    try { config=loadConfig(root,options.config); }
    catch (error) { throw new UsageError(describeConfigError(error)); }
    const report=analyzeRepository(root,config);
    const output=validateOutputSize(render(report,options.format,options.locale));
    const result=getExitCode(report,options.strict,config.failOn);
    if (options.output) {
      const saved = writeOutput(options.output,output,{forbiddenRoots:[root]});
      process.exitCode=options.quietSave?result:
        writeCliResult(process,"VEYROST-DEVKIT",result,"Report written to "+safeTerminal(saved)+"\n");
    }
    else process.exitCode=writeCliResult(process,"VEYROST-DEVKIT",result,output.endsWith("\n")?output:output+"\n");
  }
} catch(error) {
  if (error instanceof UsageError || error instanceof OutputError) {
    process.exitCode=writeCliDiagnostic(process,EXIT_CODES.USAGE,"VEYROST-DEVKIT: "+safeTerminal(error.message)+"\n");
  } else {
    process.exitCode=writeCliDiagnostic(process,EXIT_CODES.INTERNAL,"VEYROST-DEVKIT: Internal error. No successful scan result is available.\n");
  }
}
