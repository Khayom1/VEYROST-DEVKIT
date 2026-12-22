function requireValue(option, value, separated = false) {
  if (!value || (separated && value.startsWith("-"))) {
    throw new Error(option + " requires a value (use = or ./ for dash-prefixed paths)");
  }
  return value;
}

export function parseArgs(argv) {
  const result = { target:".", format:"text", output:null, config:null, help:false, version:false, strict:false };
  if (argv.length === 1 && argv[0] === "--version") { result.version = true; return result; }
  let targetSet = false;
  let afterSeparator = false;
  for (let i=0;i<argv.length;i+=1) {
    const arg = argv[i];
    if (!afterSeparator && arg==="--") { afterSeparator=true; continue; }
    if (afterSeparator || !arg.startsWith("-")) {
      if (targetSet) throw new Error("Unexpected argument: " + arg);
      result.target=arg;
      targetSet=true;
      continue;
    }
    if (arg==="--help" || arg==="-h") result.help=true;
    else if (arg==="--strict") result.strict=true;
    else if (arg==="--json") result.format="json";
    else if (arg==="--format") { result.format=requireValue(arg, argv[++i], true); }
    else if (arg.startsWith("--format=")) result.format=requireValue("--format", arg.slice(9));
    else if (arg==="--output" || arg==="-o" || arg.startsWith("--output=") || arg.startsWith("-o=")) {
      if (result.output !== null) throw new Error("Specify the output file only once (use --output or -o).");
      const equal = arg.indexOf("=");
      result.output = equal < 0 ? requireValue(arg, argv[++i], true) :
        requireValue(arg.slice(0, equal), arg.slice(equal + 1));
    }
    else if (arg==="--config") result.config=requireValue(arg, argv[++i], true);
    else if (arg.startsWith("--config=")) result.config=requireValue("--config", arg.slice(9));
    else throw new Error("Unknown option: " + arg);
  }
  if (!["text","terminal","json","markdown","md","html","svg","badge"].includes(result.format)) throw new Error("Unsupported format: " + result.format);
  return result;
}
