import { spawnSync } from 'node:child_process';
import { lstatSync, statSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SHARED_LOCAL_DIRS = ['.agents', '.hindsight'];
const BEADS_PULL_TIMEOUT_MS = 15_000;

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

function pullBeadsBestEffort(worktreePath) {
  // Non-fatal: worktree setup must succeed when offline, when `bd` is absent,
  // or when the shared Dolt server is stopped.
  try {
    spawnSync('bd', ['dolt', 'pull'], {
      cwd: worktreePath,
      stdio: 'ignore',
      timeout: BEADS_PULL_TIMEOUT_MS,
      windowsHide: true,
    });
  } catch {
    // Best-effort sync only.
  }
}

const worktreePath = resolve(process.env.ORCA_WORKTREE_PATH?.trim() || process.cwd());
const rawRootPath = process.env.ORCA_ROOT_PATH?.trim();

if (rawRootPath) {
  const rootPath = resolve(rawRootPath);
  if (!isSamePath(rootPath, worktreePath)) {
    for (const dirName of SHARED_LOCAL_DIRS) {
      linkOptionalLocalDir(rootPath, worktreePath, dirName);
    }
  }
}

pullBeadsBestEffort(worktreePath);
