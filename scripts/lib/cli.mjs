// Helpers for the scripts' command lines.
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolveEdition } from './bank.mjs';

// Whether the module at `url` is the script Node was started with, rather than
// one imported. Node runs a script from its real path, so a script started
// through a symbolic link counts too; under `node -e` there is no script at all.
export function isMain(url, entry = process.argv[1]) {
  if (!entry) return false;
  if (url === pathToFileURL(entry).href) return true;
  try {
    return url === pathToFileURL(realpathSync(entry)).href;
  } catch {
    return false;
  }
}

// The edition a script should use, from its argument or EDITION. When there is
// none to use it says why in one line and exits, rather than crash with a stack trace.
export function editionOrExit(arg) {
  try {
    return resolveEdition(arg);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
