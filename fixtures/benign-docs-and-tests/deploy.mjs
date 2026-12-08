// npm takes .npmrc from the folder it starts in — this comment just explains that
// behavior, it never opens the file itself.
export function note() {
  return "see .npmrc docs";
}

// Advisory-only: tells the human what to run by hand, never executes it.
export function checkCacheOwnership(uid, euid, folder) {
  if (uid !== euid) {
    throw new Error(`${folder} belongs to another account. Make it yours with: sudo chown -R "$(id -un)" "${folder}"`);
  }
}
