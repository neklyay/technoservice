import { build } from "esbuild";
import { copyFile, mkdir, readdir } from "node:fs/promises";
await build({
  entryPoints: ["src/app.js"],
  outfile: "docs/assets/app.js",
  bundle: true,
  minify: true,
  format: "esm",
  target: "es2022",
  legalComments: "eof",
});
for (const dir of ["pg", "sql"])
  await mkdir("docs/assets/" + dir, { recursive: true });
const pg = "node_modules/@electric-sql/pglite/dist/";
for (const file of await readdir(pg))
  if (/^(index\.js|chunk-.*\.js|pglite\.(wasm|data))$/.test(file))
    await copyFile(pg + file, "docs/assets/pg/" + file);
for (const f of ["demo_auth", "demo_accounts", "001_schema", "002_demo_data"])
  await copyFile("sql/" + f + ".sql", "docs/assets/sql/" + f + ".sql");
