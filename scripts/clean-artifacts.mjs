import { lstat, readdir, realpath, rmdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Preview by default. --apply removes only generated artifacts and the retired
// public assets listed below; recovery data, SQL dependencies and patches stay.
const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const args = process.argv.slice(2);
if (args.some(arg => arg !== '--apply')) throw new Error('Usage: node scripts/clean-artifacts.mjs [--apply]');
const apply = args.includes('--apply');
const files = [];
const directories = [];
const preserved = new Set(['artifacts/recovery', 'artifacts/recovery-sql']);
const retiredAssets = [
  'public/landing/estoque-preview.png',
  'public/landing/pdv-preview.png',
  'public/landing/relatorios-preview.png',
  'public/landing/product/mobile-sale.png',
];

function insideRoot(target) {
  const relative = path.relative(root, target);
  return relative && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

async function inspect(relative) {
  if (preserved.has(relative) || relative.endsWith('.patch')) return;
  const target = path.resolve(root, relative);
  if (!insideRoot(target)) throw new Error(`Target outside workspace: ${relative}`);
  const info = await lstat(target).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (!info || info.isSymbolicLink()) return;
  if (!insideRoot(await realpath(target))) throw new Error(`Resolved target outside workspace: ${relative}`);
  if (info.isDirectory()) {
    for (const name of await readdir(target)) await inspect(`${relative}/${name}`);
    directories.push(target);
  } else if (info.isFile()) {
    files.push({ target, bytes: info.size });
  }
}

await inspect('artifacts');
for (const asset of retiredAssets) await inspect(asset);
for (const name of await readdir(root)) {
  if (name.endsWith('.log') && (await lstat(path.join(root, name))).isFile()) await inspect(name);
}
const summary = {
  mode: apply ? 'apply' : 'preview',
  files: files.length,
  images: files.filter(({ target }) => /\.(png|jpe?g|webp|svg)$/i.test(target)).length,
  megabytes: Math.round(files.reduce((sum, file) => sum + file.bytes, 0) / 1024 ** 2 * 100) / 100,
  preserved: [...preserved, 'artifacts/**/*.patch'],
};
if (apply) {
  for (const { target } of files) {
    // Check again immediately before mutation; do not follow redirected paths.
    if (!insideRoot(await realpath(target)) || (await lstat(target)).isSymbolicLink())
      throw new Error('Cleanup target changed after inspection');
    await unlink(target);
  }
  for (const directory of directories) {
    if (!insideRoot(await realpath(directory))) throw new Error('Cleanup directory changed after inspection');
    await rmdir(directory).catch(error => {
      if (!['ENOTEMPTY', 'EEXIST'].includes(error.code)) throw error;
    });
  }
}
console.log(JSON.stringify(summary, null, 2));
if (!apply) console.log('Preview only. Add --apply to remove these generated files.');
