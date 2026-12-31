export function describeTargetStatError(error) {
  switch (error?.code) {
    case "ENOENT":
      return "Target directory does not exist. Check the path or use . for the current directory.";
    case "ENOTDIR":
      return "A component of the target path is not a directory. Check the path.";
    case "EACCES":
    case "EPERM":
      return "Target directory access was denied. Check that you have permission to read it.";
    case "ELOOP":
      return "Target path contains a symbolic-link loop. Choose a path without a loop.";
    case "ENAMETOOLONG":
      return "Target path is too long for the operating system. Use a shorter path.";
    case "EMFILE":
    case "ENFILE":
      return "The operating system has no available file handles for the target directory. Close unused applications or files and retry.";
    case "EIO":
      return "Target filesystem reported an I/O error. Check that the directory is readable before retrying.";
    case "ESTALE":
      return "Target filesystem reported a stale file handle. Restore access to the directory before retrying.";
    case "ETIMEDOUT":
      return "Target filesystem did not respond in time. Check that the directory is accessible before retrying.";
    case "ENOTCONN":
      return "Target filesystem is disconnected. Restore access to the directory before retrying.";
    default:
      return "Target directory is unavailable.";
  }
}
