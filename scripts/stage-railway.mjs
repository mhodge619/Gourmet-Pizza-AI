import { copyFile, mkdir, mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// Start with an empty directory every time. Never upload the whole workspace.
const destination = await mkdtemp(join(tmpdir(), "pizza-railway-"));
const files = [
  "package.json","package-lock.json","tsconfig.json","next.config.mjs","postcss.config.mjs",
  "scripts/next.mjs","scripts/railway.mjs","data/restaurant/menu.json",
  "data/restaurant/policies.json","demo/tool-inputs.json",
];
for (const entry of await readdir("src", { recursive:true, withFileTypes:true })) {
  if (entry.isSymbolicLink()) throw new Error("Remove links from src before packaging.");
  if (entry.isFile() && /\.(tsx?|css|svg)$/.test(entry.name))
    files.push(join(entry.parentPath, entry.name));
}
for (const file of files) {
  const target = join(destination, file);
  await mkdir(dirname(target), {recursive:true});
  await copyFile(file, target);
}
console.log(destination);
