import { lstatSync, statSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SHARED_LOCAL_DIRS = ['.agents', '.hindsight'];

function isSamePath(left, right) {
  if (process.platform === 'win32') {
    return left.toLowerCase() === right.toLowerCase();
  }
  return left === right;
}

function isExistingDirectory(dirPath) {
  try {
    return statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
}

function pathExists(targetPath) {
  try {
    lstatSync(targetPath);
    return true;
  } catch {
    return false;
  }
}

function linkOptionalLocalDir(rootPath, worktreePath, dirName) {
  const sourcePath = join(rootPath, dirName);
  const targetPath = join(worktreePath, dirName);

  if (pathExists(targetPath) || !isExistingDirectory(sourcePath)) return;

  // Windows directory junctions need no elevated privileges and keep
  // `git status` clean when ignore rules match child paths or trailing slashes.
  const linkType = process.platform === 'win32' ? 'junction' : 'dir';
  try {
    symlinkSync(sourcePath, targetPath, linkType);
  } catch (error) {
    if (error && typeof error === 'object' && error.code === 'EEXIST') return;
    throw error;
  }
}

const rawRootPath = process.env.ORCA_ROOT_PATH?.trim();
if (!rawRootPath) process.exit(0);

const rootPath = resolve(rawRootPath);
const worktreePath = resolve(process.env.ORCA_WORKTREE_PATH?.trim() || process.cwd());
if (isSamePath(rootPath, worktreePath)) process.exit(0);

for (const dirName of SHARED_LOCAL_DIRS) {
  linkOptionalLocalDir(rootPath, worktreePath, dirName);
}
