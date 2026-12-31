// Keep report-stream errors bounded and distinct from repository findings.
// This does not change artifact writes or retry partially delivered output.
const DESTINATION_ERRORS = new Map([
  ["ENOSPC", "Terminal output storage is full or its quota is exhausted."],
  ["EDQUOT", "Terminal output storage is full or its quota is exhausted."],
  ["EROFS", "Terminal output storage is read-only."],
  ["EFBIG", "Terminal output exceeds the destination file size limit."],
  ["EIO", "Terminal output storage reported an I/O error."],
  ["ESTALE", "Terminal output storage reported a stale file handle."],
  ["EBADF", "Terminal output destination is not an open writable descriptor."],
  ["EACCES", "Terminal output destination access was denied."],
  ["EPERM", "Terminal output destination access was denied."]
]);

export function installCliStreamHandlers(program) {
  // Commands may write multiple acknowledgments; retain the first diagnostic
  // rather than reporting the same failed destination for every chunk.
  let stdoutDiagnosticSent = false;
  for (const stream of [process.stdout, process.stderr]) {
    stream.on("error", error => {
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
        process.stderr.write(program + ": " + message + " Check the output destination.\n");
      }
    });
  }
}
