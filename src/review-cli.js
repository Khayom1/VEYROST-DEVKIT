#!/usr/bin/env node
import fs from "node:fs";
import { installCliStreamHandlers, writeCliResult, writeCliDiagnostic } from "./cli-streams.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeRepository } from "./engine.js";
import { loadConfig, describeConfigError } from "./config.js";
import { TOOL_VERSION } from "./constants.js";
import { describeTargetStatError } from "./target-diagnostic.js";
import { createSnapshot, readSnapshot, serializeSnapshot, SnapshotError } from "./review-snapshot.js";
import { compareSnapshots } from "./review-compare.js";
import { renderSnapshotInspection, renderSnapshotInspectionMarkdown } from "./review-inspect.js";
import { renderReviewGuide } from "./review-guide.js";
import { renderReviewLocales } from "./review-languages.js";
import { localizedReviewSaveNotice } from "./review-save-notice.js";
import { renderComparison, safeTerminal } from "./review-render.js";
import { isHtmlLocale, HTML_LOCALES, HTML_LOCALE_LIST } from "./html-locale.js";
import { isReviewLocale, REVIEW_LOCALES, REVIEW_LOCALE_LIST } from "./review-locale.js";
import { writeOutput, validateOutputPath, validateOutputSize, OutputError } from "./output.js";

class UsageError extends Error {}
const standaloneVersion = "Use --version by itself.";
const reviewCommands = new Set(["snapshot", "inspect", "compare", "guide"]);
const reportLocaleList = [...new Set([...REVIEW_LOCALES, ...HTML_LOCALES])].join(", ");
function isCompactHumanReview(options) {
  return options.command === "inspect" ? ["text","markdown"].includes(options.format) :
    options.command === "compare" && ["summary","summary-md"].includes(options.format);
}
function rejectAttachedSwitch(arg) {
  const match = /^(--help|-h|--version|--json)=/.exec(arg);
  if (match) throw new UsageError(match[1] + " does not take a value.");
}
function requireValue(option, value, separated) {
  if (!value || (separated && value.startsWith("-"))) {
    const hint = ["--format", "--locale", "--fail-on"].includes(option)
      ? " (see --help for supported choices)."
      : " (use = or ./ for dash-prefixed paths).";
    throw new UsageError(option + " requires a value" + hint);
  }
  return value;
}
export function parseReviewArgs(argv) {
  const result = {command:null,target:".",input:null,before:null,after:null,output:null,config:null,format:"text",failOn:"high",help:false,version:false};
  if (!argv.length) { result.help = true; return result; }
  rejectAttachedSwitch(argv[0]);
  if (argv.length === 1 && ["--help","-h"].includes(argv[0])) { result.help = true; return result; }
  if (argv[0] === "--version") {
    if (argv.length !== 1) throw new UsageError(standaloneVersion);
    result.version = true;
    return result;
  }
  if (argv[0] === "help") {
    if (argv.length > 2 || (argv.length === 2 && !reviewCommands.has(argv[1]))) {
      throw new UsageError("Use veyrost-review help [snapshot|inspect|compare|guide].");
    }
    result.command = argv[1] ?? null;
    result.help = true;
    return result;
  }
  if (argv[0] === "--locales" || argv[0].startsWith("--locales=")) {
    throw new UsageError("For the language list, run veyrost-review guide --locales.");
  }
  result.command = argv[0];
  if (!reviewCommands.has(result.command)) throw new UsageError("Expected snapshot, inspect, compare or guide; use --help for examples.");
  // The guide accepts no local paths or output options, and never falls
  // through to the saved-artifact or scanner command parser.
  if (result.command === "guide") {
    for (let index = 1; index < argv.length; index += 1) {
      const arg = argv[index];
      rejectAttachedSwitch(arg);
      if (arg === "--version") throw new UsageError(standaloneVersion);
      if (["--help","-h"].includes(arg)) { result.help = true; continue; }
      if (arg === "--locales") {
        if (result.listLocales) throw new UsageError("An option was supplied more than once.");
        result.listLocales = true;
        continue;
      }
      if (arg.startsWith("--locales=")) throw new UsageError("--locales does not take a value.");
      if (arg !== "--locale" && !arg.startsWith("--locale=")) {
        throw new UsageError("Guide accepts --locale CODE, --locales or --help.");
      }
      if (result.locale !== undefined) throw new UsageError("An option was supplied more than once.");
      const value = arg === "--locale" ? argv[++index] : arg.slice(9);
      if (!value || (arg === "--locale" && value.startsWith("-"))) {
        throw new UsageError("Guide --locale requires one language code.");
      }
      result.locale = value;
      if (!isReviewLocale(result.locale)) throw new UsageError("Guide locale must be one of: " + REVIEW_LOCALE_LIST + ".");
    }
    if (result.listLocales && result.locale !== undefined) {
      throw new UsageError("--locales cannot be combined with --locale CODE.");
    }
    return result;
  }
  const positional = [], seen = new Set();
  let afterSeparator = false;
  for (let index = 1; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!afterSeparator && arg === "--") { afterSeparator = true; continue; }
    if (!afterSeparator) rejectAttachedSwitch(arg);
    if (!afterSeparator && arg === "--version") throw new UsageError(standaloneVersion);
    if (!afterSeparator && ["--help","-h"].includes(arg)) { result.help = true; continue; }
    if (!afterSeparator && arg.startsWith("-")) {
      const equal = arg.indexOf("=");
      const flag = equal < 0 ? arg : arg.slice(0,equal);
      if (flag === "--quiet-save") {
        if (equal >= 0) throw new UsageError("--quiet-save does not take a value.");
        if (seen.has("quietSave")) throw new UsageError("An option was supplied more than once.");
        if (result.command === "snapshot") throw new UsageError("--quiet-save is only available with compact inspect or compare output.");
        seen.add("quietSave");
        result.quietSave = true;
        continue;
      }
      if (flag === "--locales") {
        throw new UsageError("For the language list, run veyrost-review guide --locales.");
      }
      if (flag === "--strict") {
        throw new UsageError("--strict is a veyrost-devkit scanner option. Use veyrost-review compare --help for comparison thresholds.");
      }
      const names = {"--output":"output","-o":"output","--config":"config","--format":"format","--fail-on":"failOn","--locale":"locale"};
      const wantsJson = arg === "--json";
      const field = wantsJson ? "format" : names[flag];
      if (!field) throw new UsageError("Unsupported option for this command. Run veyrost-review " + result.command + " --help.");
      if (wantsJson && result.command === "snapshot") {
        throw new UsageError("Snapshot output is already JSON. Omit --json and use snapshot --output FILE.");
      }
      if (flag === "--format" && result.command === "snapshot") {
        throw new UsageError("Snapshot output is always JSON. Use --format with compare or inspect --format markdown.");
      }
      const inspectPresentation = result.command === "inspect" && (wantsJson || field === "locale" || flag === "--format");
      if (field === "locale" && result.command === "snapshot") {
        throw new UsageError("--locale is available with inspect text or Markdown, or compare HTML, summary or summary-md only.");
      }
      const requiredCommand = inspectPresentation ? null : {config:"snapshot",format:"compare",failOn:"compare",locale:"compare"}[field];
      if (requiredCommand && result.command !== requiredCommand) {
        throw new UsageError("Unsupported option for this command: " + flag + " is only available with " + requiredCommand +
          ". Run veyrost-review " + requiredCommand + " --help.");
      }
      if (seen.has(field)) throw new UsageError("An option was supplied more than once.");
      seen.add(field);
      result[field] = wantsJson ? "json" :
        requireValue(flag,equal < 0 ? argv[++index] : arg.slice(equal+1),equal < 0);
      if (flag === "--format" && result.command === "inspect") {
        // Use the same presentation aliases as the scanner and comparison.
        // Canonicalize before locale and quiet-save validation.
        if (result.format === "terminal") result.format = "text";
        else if (result.format === "md") result.format = "markdown";
      }
      if (flag === "--format" && result.command === "inspect" && !["text","json","markdown"].includes(result.format)) {
        throw new UsageError("Inspect format must be text (default), json (compact summary), or markdown. --json is a shortcut for --format json. Run veyrost-review inspect --help.");
      }
      if (field === "format" && result.command === "compare") {
        if (["svg","badge"].includes(result.format)) {
          throw new UsageError("SVG score cards and badges are whole-project scanner formats. Run veyrost-devkit --help.");
        }
        if (!["text","terminal","summary","summary-md","summary-json","json","markdown","md","html"].includes(result.format)) throw new UsageError("Comparison format must be text, summary, summary-md, summary-json, json, markdown or html. Aliases: terminal for text; md for markdown.");
      }
      if (field === "failOn") {
        if (!["critical","high","medium","low","info","none"].includes(result.failOn)) throw new UsageError("fail-on must be critical, high, medium, low, info or none.");
      }
      if (field === "locale" && !isReviewLocale(result.locale) && !isHtmlLocale(result.locale)) {
        throw new UsageError("Report locale must be one of: " + reportLocaleList + ".");
      }
    } else positional.push(arg);
  }
  if (result.help) return result;
  if (result.command === "compare") {
    if (result.locale !== undefined && !["html","summary","summary-md"].includes(result.format)) throw new UsageError("--locale requires --format html or summary (or summary-md).");
    if (result.locale !== undefined) {
      if (result.format === "html" && !isHtmlLocale(result.locale)) throw new UsageError("HTML locale must be one of: " + HTML_LOCALE_LIST + ".");
      if (result.format !== "html" && !isReviewLocale(result.locale)) throw new UsageError("Review locale must be one of: " + REVIEW_LOCALE_LIST + ".");
    }
  }
  // Validate quiet-save's presentation and destination before requesting
  // input paths. Help still works without paths and no snapshot is opened.
  if (result.command === "compare" && result.quietSave && (!result.output || !isCompactHumanReview(result))) {
    throw new UsageError("--quiet-save requires --output FILE with inspect text or Markdown, or compare --format summary or summary-md.");
  }
  if (result.command === "snapshot") {
    if (positional.length > 1) throw new UsageError("snapshot accepts one target directory.");
    if (positional[0] === "") throw new UsageError("Target directory cannot be empty. Omit it or use .");
    result.target = positional[0] ?? ".";
    if (!result.output) throw new UsageError("snapshot requires --output FILE outside the target directory.");
  } else if (result.command === "inspect") {
    // Explain incompatible presentation options before a missing input,
    // just as compare does. Neither check opens a snapshot.
    if (result.locale !== undefined && result.format === "json") throw new UsageError("--locale is available for inspect text or Markdown only; omit it for JSON (--json or --format json).");
    if (result.locale !== undefined && !isReviewLocale(result.locale)) throw new UsageError("Inspect locale must be one of: " + REVIEW_LOCALE_LIST + ".");
    if (result.quietSave && (!result.output || !isCompactHumanReview(result))) {
      throw new UsageError("--quiet-save requires --output FILE with inspect text or Markdown, or compare --format summary or summary-md.");
    }
    if (positional.length !== 1) throw new UsageError("inspect requires exactly one SNAPSHOT.json.");
    if (positional[0] === "") throw new UsageError("SNAPSHOT.json path cannot be empty.");
    result.input = positional[0];
  } else {
    if (positional.length !== 2) throw new UsageError("compare requires BEFORE.json and AFTER.json.");
    [result.before,result.after] = positional;
    if (result.before === "") throw new UsageError("BEFORE.json path cannot be empty.");
    if (result.after === "") throw new UsageError("AFTER.json path cannot be empty.");

  }
  return result;
}
export function reviewHelp(command) {
  if (command === "guide") {
    return [
      "VEYROST REVIEW GUIDE — print a localized, static overview of saved-snapshot commands",
      "",
      "Usage: veyrost-review guide [--locale CODE | --locales]",
      "  --locale CODE    " + REVIEW_LOCALE_LIST + " (default en)",
      "  --locales        Show language names and actual compact review / HTML availability",
      "  --help, -h       Show guide help",
      "",
      "Prints instructions only; does not execute examples, read projects or snapshots, or write files.",
      "The selected language applies only to the guide. CLI help and errors remain English.",
      ""
    ].join("\n");
  }
  if (command === "snapshot") {
    return [
      "VEYROST REVIEW SNAPSHOT — capture portable repository evidence",
      "",
      "Usage:",
      "  veyrost-review snapshot [DIRECTORY] --output FILE [--config FILE]",
      "",
      "Options:",
      "  --output FILE, -o   Required: save evidence to a new file outside the scanned directory",
      "  --config FILE       Read config relative to DIRECTORY, unless absolute",
      "  --help, -h          Show snapshot help",
      "",
      "DIRECTORY defaults to the current directory. The output parent must exist.",
      "Relative --output paths start at the current working directory.",
      "Put options before -- for a dash-prefixed directory.",
      "Snapshot evidence is always JSON; no format flag is needed. Its filename extension does not select a format.",
      "Existing output files, output symlinks and symlink parents are refused.",
      "A complete snapshot captures existing findings without applying a comparison threshold.",
      "",
      "Exit codes:",
      "  0 Complete capture, including existing findings",
      "  2 Invalid arguments, target, config or output",
      "  3 Unexpected internal error",
      "  4 Incomplete scan; evidence is saved but cannot pass a comparison gate",
      "",
      "Example (create the sibling artifacts directory first):",
      "  veyrost-review snapshot . --output ../review-artifacts/before.json",
      ""
    ].join("\n");
  }
  if (command === "inspect") {
    return [
      "VEYROST REVIEW INSPECT — show a short summary of one saved snapshot",
      "",
      "Usage:",
      "  veyrost-review inspect SNAPSHOT.json [--json | --format TYPE] [--locale CODE] [--output FILE] [--quiet-save]",
      "",
      "Validates the file and prints capture time, recorded coverage, score and counts to stdout.",
      "Use --format TYPE: text (default), json (compact summary), or markdown.",
      "Format aliases: terminal = text; md = markdown.",
      "--json is a shortcut for --format json, not the full snapshot. Specify the format only once.",
      "Markdown contains a compact heading, summary items and integrity caveat.",
      "Use --locale CODE for text or Markdown: " + REVIEW_LOCALE_LIST + " (default en; not with JSON).",
      "Use --output FILE or -o FILE to save the summary to a new file instead of stdout.",
      "Output filename extensions do not select a format. Use --format (default text) or --json.",
      "Explicit non-English human locales acknowledge saving with the exit code, without the destination path.",
      "Use --quiet-save with --output and inspect text or Markdown to omit only the save acknowledgment; errors and exit codes remain.",
      "The summary never contains file paths. No project files are read, and no gate is run.",
      "Relative snapshot and output paths start at the current working directory.",
      "Use -- before a dash-prefixed filename; --help or -h displays this help.",
      "",
      "Exit codes:",
      "  0 Valid snapshot with complete declared coverage (not a gate result)",
      "  2 Invalid arguments, unreadable/invalid snapshot or unavailable output",
      "  3 Unexpected internal error",
      "  4 Valid snapshot with incomplete declared coverage",
      ""
    ].join("\n");
  }
  if (command === "compare") {
    return [
      "VEYROST REVIEW COMPARE — compare two saved snapshots",
      "",
      "Usage:",
      "  veyrost-review compare BEFORE.json AFTER.json [options]",
      "",
      "Options:",
      "  --format TYPE       text (default; terminal alias), summary, summary-md, summary-json, json, markdown (md alias), html",
      "                       summary: compact status, counts and coverage",
      "                       summary-md: compact Markdown status, counts and coverage",
      "                       summary-json: machine-readable aggregate outcome; no individual evidence",
      "  --locale CODE      HTML, summary or summary-md (default en); HTML: " + HTML_LOCALE_LIST,
      "                       summary/summary-md: " + REVIEW_LOCALE_LIST + " (explicit format required)",
      "  --json              Shortcut for --format json; specify the format only once",
      "  --output FILE, -o   Save to a new file instead of stdout; its parent must exist",
      "                       Non-English summary/summary-md: localized acknowledgment with exit code, no destination path",
      "  --quiet-save        With --output and summary/summary-md, omit the save acknowledgment",
      "                      Errors and comparison exit codes remain unchanged",
      "  --fail-on LEVEL    critical, high (default), medium, low, info, none",
      "  --help, -h          Show compare help",
      "",
      "Inputs must be schema-1 snapshots containing schema-2 reports, at most 32 MiB each.",
      "Output filename extensions do not select a format. Use --format (default text) or --json.",
      "Relative snapshot and output paths start at the current working directory.",
      "Put options before -- for dash-prefixed snapshot filenames.",
      "Before and after are used in the supplied order; do not sort by capture time.",
      "Findings are never called resolved when evidence is incomplete or incompatible.",
      "",
      "Exit codes:",
      "  0 Complete compatible evidence without threshold regressions",
      "  1 Introduced or worsened findings meet the threshold",
      "  2 Invalid arguments, artifact or output",
      "  3 Unexpected internal error",
      "  4 Incomplete or incompatible evidence, even with --fail-on none",
      "",
      "Example:",
      "  veyrost-review compare ../review-artifacts/before.json ../review-artifacts/after.json --format json",
      ""
    ].join("\n");
  }
  return [
    "VEYROST REVIEW — offline, coverage-aware repository changes",
    "",
    "Usage:",
    "  veyrost-review snapshot [DIRECTORY] --output FILE [--config FILE]",
    "  veyrost-review compare BEFORE.json AFTER.json [options]",
    "  veyrost-review inspect SNAPSHOT.json [--json | --format TYPE] [--locale CODE] [--output FILE] [--quiet-save]",
    "  veyrost-review guide [--locale CODE | --locales]",
    "  veyrost-review help [snapshot|inspect|compare|guide]",
    "  Use help COMMAND for command-specific examples.",
    "",
    "Snapshot captures existing debt; a complete capture exits 0 even with findings.",
    "Choose a NEW output file OUTSIDE the scanned directory. Its parent must exist.",
    "No output file is overwritten; output symlinks and symlink parents are refused.",
    "Config paths are relative to DIRECTORY, unless absolute.",
    "",
    "Compare options:",
    "  --format TYPE       text (default), summary, summary-md, summary-json, json, markdown, html",
    "  --locale CODE       HTML, summary or summary-md (default en); HTML: " + HTML_LOCALE_LIST,
    "                       summary/summary-md: " + REVIEW_LOCALE_LIST + " (explicit format required)",
    "  --json              Shortcut for --format json; specify the format only once",
    "  --output FILE, -o   Save a new report file instead of stdout",
    "  --quiet-save        Omit only the save acknowledgment for saved compact inspect text/Markdown or compare summary/summary-md",
    "  --fail-on LEVEL    critical, high (default), medium, low, info, none",
    "  --help, -h         Show help",
    "  --version          Show tool version (standalone option)",
    "",
    "Exit codes:",
    "  0 Complete capture or inspected evidence, or comparison without threshold regressions",
    "  1 Introduced/worsened findings meet the comparison threshold",
    "  2 Invalid arguments, config, artifact or output",
    "  3 Unexpected internal error",
    "  4 Incomplete scan or incompatible evidence (even with --fail-on none)",
    "",
    "Example (create a sibling artifacts directory first):",
    "  mkdir ../review-artifacts",
    "  veyrost-review snapshot . --output ../review-artifacts/before.json",
    "  # Make and test your changes",
    "  veyrost-review snapshot . --output ../review-artifacts/after.json",
    "  veyrost-review compare ../review-artifacts/before.json ../review-artifacts/after.json",
    "  veyrost-review compare ../review-artifacts/before.json ../review-artifacts/after.json --format html --output ../review-artifacts/review.html",
    "",
    "Inputs: schema-1 snapshot envelopes containing schema-2 reports, at most 32 MiB.",
    "Missing findings are never called resolved when evidence is incomplete/incompatible.",
    "No network, repository code execution or runtime dependencies. Filenames remain sensitive.",
    "Digests check integrity, not authenticity. Three credential patterns are not exhaustive coverage.",
    ""
  ].join("\n");
}
function readLabeledSnapshot(filename, label) {
  try { return readSnapshot(filename); }
  catch (error) {
    if (!(error instanceof SnapshotError)) throw error;
    throw new SnapshotError(label + ": " + error.message);
  }
}
// The writer and exit status stay unchanged. Quiet saves perform no stdout
// write at all, and failed writes still reach the existing error handler.
function saveReviewResult(options, output, exitCode, io) {
  const target = writeOutput(options.output,output);
  if (options.quietSave) return exitCode;
  const notice = isCompactHumanReview(options) && options.locale !== undefined && options.locale !== "en"
    ? localizedReviewSaveNotice(options.locale,options.command,exitCode)
    : (options.command === "inspect" ? "Inspection written to " : "Review written to ") + safeTerminal(target) + "\n";
  return writeCliResult(io,"VEYROST REVIEW",exitCode,notice);
}
export function runReview(argv = process.argv.slice(2), io = process) {
  try {
    const options = parseReviewArgs(argv);
    if (options.help) return writeCliResult(io,"VEYROST REVIEW",0,reviewHelp(options.command));
    if (options.version) return writeCliResult(io,"VEYROST REVIEW",0,TOOL_VERSION + "\n");
    if (options.command === "guide") {
      return writeCliResult(io,"VEYROST REVIEW",0,options.listLocales ? renderReviewLocales() : renderReviewGuide(options.locale));
    }
    if (options.command === "snapshot") {
      const root = path.resolve(options.target);
      let stat;
      try { stat = fs.statSync(root); } catch (error) { throw new UsageError(describeTargetStatError(error)); }
      if (!stat.isDirectory()) throw new UsageError("Target must be a directory.");
      validateOutputPath(options.output,{forbiddenRoots:[root]});
      let config;
      try { config = loadConfig(root,options.config); }
      catch (error) { throw new UsageError(describeConfigError(error)); }
      const snapshot = createSnapshot(analyzeRepository(root,config));
      const target = writeOutput(options.output,serializeSnapshot(snapshot),{forbiddenRoots:[root]});
      const exitCode = snapshot.report.coverage.complete ? 0 : 4;
      return writeCliResult(io,"VEYROST REVIEW",exitCode,"Snapshot written to " + safeTerminal(target) + "\n",
        snapshot.report.coverage.complete ?
          "COMPLETE for the declared policy; existing findings captured: " + snapshot.report.findings.length + ".\n" :
          "INCOMPLETE — evidence saved, but this scan cannot pass a comparison gate.\n");
    }
    if (options.output) validateOutputPath(options.output);
    if (options.command === "inspect") {
      const snapshot = readLabeledSnapshot(options.input, "SNAPSHOT.json");
      const output = options.format === "markdown" ?
        renderSnapshotInspectionMarkdown(snapshot, options.locale) :
        renderSnapshotInspection(snapshot, options.format === "json", options.locale);
      const exitCode = snapshot.report.coverage.complete ? 0 : 4;
      return options.output ? saveReviewResult(options,output,exitCode,io) :
        writeCliResult(io,"VEYROST REVIEW",exitCode,output);
    }
    const before = readLabeledSnapshot(options.before, "BEFORE.json");
    const after = readLabeledSnapshot(options.after, "AFTER.json");
    const result = compareSnapshots(before,after,{failOn:options.failOn});
    const output = validateOutputSize(renderComparison(result,options.format,options.locale,{before:before.report.version,after:after.report.version}));
    return options.output ? saveReviewResult(options,output,result.exitCode,io) :
      writeCliResult(io,"VEYROST REVIEW",result.exitCode,output);
  } catch (error) {
    if (error instanceof UsageError || error instanceof SnapshotError || error instanceof OutputError) {
      return writeCliDiagnostic(io,2,"VEYROST REVIEW: " + safeTerminal(error.message) + "\n");
    }
    return writeCliDiagnostic(io,3,"VEYROST REVIEW: Internal error. No successful gate result is available.\n");
  }
}
function isMainModule() {
  try {
    return Boolean(process.argv[1]) &&
      fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch { return false; }
}
if (isMainModule()) {
  installCliStreamHandlers("VEYROST REVIEW");
  process.exitCode = runReview();
}
