// Keep report-stream errors bounded and distinct from repository findings.
// This does not change artifact writes or retry partially delivered output.
const DESTINATION_ERRORS = new Map([
  ["ENOSPC", "Terminal output storage is full or its quota is exhausted."],
  ["EDQUOT", "Terminal output storage is full or its quota is exhausted."],
  ["EROFS", "Terminal output storage is read-only."],
  ["EFBIG", "Terminal output exceeds the destination file size limit."],
  ["EIO", "Terminal output storage reported an I/O error."],
  ["ESTALE", "Terminal output storage reported a stale file handle."],
  ["ETIMEDOUT", "Terminal output destination did not respond in time."],
  ["ENOTCONN", "Terminal output destination is disconnected."],
  ["EBADF", "Terminal output destination is not an open writable descriptor."],
  ["EACCES", "Terminal output destination access was denied."],
  ["EPERM", "Terminal output destination access was denied."]
]);

// Native stream wrappers may emit an error synchronously rather than throw.
// Remember that failure before the command assigns its eventual exit status.
const observedOutputErrors = new WeakMap();
function observedResult(io, result) {
  if (!observedOutputErrors.has(io.stdout)) return undefined;
  const code = observedOutputErrors.get(io.stdout);
  return result || (code === "EPIPE" ? 1 : DESTINATION_ERRORS.has(code) ? 2 : 3);
}

// A synchronous writer can fail before the native error listener runs.
// The caller already knows the report/gate result; retain it and stop
// delivering the remaining chunks. Do not retry or expose native prose.
export function writeCliResult(io, program, result, ...chunks) {
  try {
    for (const chunk of chunks) {
      io.stdout.write(chunk);
      const failed = observedResult(io, result);
      if (failed !== undefined) return failed;
    }
    return result;
  } catch (error) {
    const failed = observedResult(io, result);
    if (failed !== undefined) return failed;
    if (error?.code === "EPIPE") return result || 1;
    const message = DESTINATION_ERRORS.get(error?.code);
    try { io.stderr.write(program + ": " + (message ?? "Terminal output could not be delivered.") + " Check the output destination.\n"); }
    catch { /* No usable diagnostic destination. */ }
    return result || (message ? 2 : 3);
  }
}

// Failed diagnostic delivery cannot change a known command failure or
// trigger a second attempted write to the same unusable destination.
export function writeCliDiagnostic(io, exitCode, message) {
  try { io.stderr.write(message); }
  catch { /* Preserve the known failure without exposing native text. */ }
  return exitCode;
}

export function installCliStreamHandlers(program) {
  // Commands may write multiple acknowledgments; retain the first diagnostic
  // rather than reporting the same failed destination for every chunk.
  let stdoutDiagnosticSent = false;
  for (const stream of [process.stdout, process.stderr]) {
    stream.on("error", error => {
      if (stream === process.stdout && !observedOutputErrors.has(stream)) observedOutputErrors.set(stream,error?.code);
      if (error.code === "EPIPE") {
        process.exitCode ||= 1;
        return;
      }
      const destinationMessage = DESTINATION_ERRORS.get(error.code);
      const message = destinationMessage ?? "Terminal output could not be delivered.";
      // Preserve an already determined nonzero scan/gate result. A successful
      // result cannot be reported as delivered when its output failed.
      process.exitCode ||= destinationMessage ? 2 : 3;
      if (stream === process.stdout && !stdoutDiagnosticSent) {
        stdoutDiagnosticSent = true;
        // A wrapper or restricted terminal can throw while attempting the
        // secondary diagnostic. Keep the prior exit result and saved evidence;
        // neither stream is a safe place for a retry or native exception text.
        try { process.stderr.write(program + ": " + message + " Check the output destination.\n"); }
        catch { /* The original output failure already established a nonzero exit. */ }
      }
    });
  }
}
