#!/usr/bin/env node
// build-repo.mjs — 生成 Sileo / APT 源索引
//
// 产物（都放在脚本所在目录）：
//   Packages      纯文本索引
//   Packages.gz   gzip 版（Sileo 优先读这个）
//   Release       源元信息 + 各文件校验和
//   index.html    浏览器打开时的说明页
//   sileo-featured.json  精选位
//
//   node build-repo.mjs            # 用 debs/ 下所有 .deb
//   node build-repo.mjs --base https://axisovo.github.io/sileo-repo
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const BASE = flag("base", process.env.REPO_BASE || "https://axisovo.github.io/sileo-repo").replace(/\/$/, "");
const ORIGIN = flag("origin", "axisovo");
const LABEL = flag("label", "axis 的越狱源 · DSH");
const DEB_DIR = path.join(ROOT, "debs");
/** 超过 GitHub blob 上限的包放到 Release，索引里用绝对 URL。 */
const EXTERNAL = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, "external.json"), "utf8")); } catch { return {}; }
})();

const hash = (buf, algo) => crypto.createHash(algo).update(buf).digest("hex");
const debField = (file, field) => {
  try {
    return execFileSync("dpkg-deb", ["-f", file, field], { encoding: "utf8" }).trim();
  } catch { return ""; }
};

/** 读取 deb 的控制字段，拼成 Packages 段落。 */
function stanza(file) {
  const full = path.join(DEB_DIR, file);
  const buf = fs.readFileSync(full);
  const fieldNames = ["Package", "Name", "Version", "Architecture", "Description", "Maintainer", "Author", "Section", "Priority", "Depends", "Tag", "Installed-Size"];
  const fields = {};
  for (const name of fieldNames) {
    const value = debField(full, name);
    if (value) fields[name] = value;
  }
  const lines = [];
  for (const [name, value] of Object.entries(fields)) {
    if (name === "Description") continue; // 放到最后，多行描述要特殊处理
  }
  lines.push(`Package: ${fields.Package || file}`);
  if (fields.Name) lines.push(`Name: ${fields.Name}`);
  lines.push(`Version: ${fields.Version || "0.0.0"}`);
  lines.push(`Architecture: ${fields.Architecture || "iphoneos-arm64"}`);
  if (fields.Section) lines.push(`Section: ${fields.Section}`);
  if (fields.Priority) lines.push(`Priority: ${fields.Priority}`);
  if (fields.Depends) lines.push(`Depends: ${fields.Depends}`);
  if (fields.Maintainer) lines.push(`Maintainer: ${fields.Maintainer}`);
  if (fields.Author) lines.push(`Author: ${fields.Author}`);
  if (fields["Installed-Size"]) lines.push(`Installed-Size: ${fields["Installed-Size"]}`);
  if (fields.Tag) lines.push(`Tag: ${fields.Tag}`);
  lines.push(`Filename: ${EXTERNAL[file] || `./debs/${file}`}`);
  lines.push(`Size: ${buf.length}`);
  lines.push(`MD5sum: ${hash(buf, "md5")}`);
  lines.push(`SHA1: ${hash(buf, "sha1")}`);
  lines.push(`SHA256: ${hash(buf, "sha256")}`);
  const desc = (fields.Description || fields.Name || file).split("\n");
  lines.push(`Description: ${desc[0]}`);
  for (const extra of desc.slice(1)) lines.push(` ${extra.trim()}`);
  return lines.join("\n");
}

const debs = fs.readdirSync(DEB_DIR).filter((f) => f.endsWith(".deb")).sort();
if (debs.length === 0) {
  process.stderr.write("debs/ 里没有 .deb\n");
  process.exit(1);
}

const packages = debs.map(stanza).join("\n\n") + "\n";
fs.writeFileSync(path.join(ROOT, "Packages"), packages);
fs.writeFileSync(path.join(ROOT, "Packages.gz"), zlib.gzipSync(Buffer.from(packages, "utf8"), { level: 9 }));

const packagesBuf = fs.readFileSync(path.join(ROOT, "Packages"));
// Release 里的校验和必须覆盖客户端会下载的每一个索引文件。
// Sileo 优先取 Packages.gz，只列 Packages 会直接报 "Hash for Packages.g is invalid"。
const indexFiles = ["Packages", "Packages.gz"].filter((f) => fs.existsSync(path.join(ROOT, f)));
const sumLines = (algo) => indexFiles.map((f) => {
  const buf = fs.readFileSync(path.join(ROOT, f));
  return ` ${hash(buf, algo)} ${buf.length} ${f}`;
});

const release = [
  `Origin: ${ORIGIN}`,
  `Label: ${LABEL}`,
  "Suite: stable",
  "Version: 1.0",
  "Codename: ios",
  "Architectures: iphoneos-arm64 iphoneos-arm64e",
  "Components: main",
  "Description: DeepSeek Harness 的越狱源（RootHide rootless）",
  `Date: ${new Date().toUTCString()}`,
  "MD5Sum:",
  ...sumLines("md5"),
  "SHA1:",
  ...sumLines("sha1"),
  "SHA256:",
  ...sumLines("sha256"),
  "",
].join("\n");
fs.writeFileSync(path.join(ROOT, "Release"), release);

const featured = {
  featured: debs.filter((f) => f.includes("roothide")).map((file, index) => ({
    package: `com.axisovo.${file.split("_")[0]}`,
    icon: "./icons/icon-512.png",
    title: "DSH — DeepSeek Harness",
    subtitle: "iOS RootHide 越狱上的双端客户端",
    banner: "./icons/icon-512.png",
    order: index,
  })),
};
fs.writeFileSync(path.join(ROOT, "sileo-featured.json"), JSON.stringify(featured, null, 2));

const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${LABEL}</title>
<style>
 body{background:#0b0f16;color:#cbd3e6;font:500 15px/1.6 -apple-system,"PingFang SC",sans-serif;margin:0;padding:32px 20px}
 h1{font-size:20px;margin:0 0 6px} .dim{color:#7d879b;font-size:13px}
 a{color:#5db0ff} code{background:rgba(255,255,255,.06);padding:2px 6px;border-radius:6px;font-size:13px}
 ul{padding-left:18px} li{margin:6px 0}
 .card{border:1px solid rgba(128,138,158,.28);border-radius:14px;padding:16px;margin:16px 0;background:rgba(255,255,255,.02)}
</style></head><body>
<h1>${LABEL}</h1>
<div class="dim">GitHub Pages 托管的 APT 源 · RootHide rootless（iphoneos-arm64）</div>

<div class="card">
  <div><b>在 Sileo 里添加</b></div>
  <div style="margin-top:6px"><code>${BASE}</code></div>
</div>

<div class="card">
  <div><b>包含的包</b></div>
  <ul>${debs.map((f) => `<li><code>${f}</code></li>`).join("")}</ul>
</div>

<div class="card">
  <div><b>手动安装</b></div>
  <div style="margin-top:6px"><code>dpkg -i debs/&lt;包名&gt;.deb</code></div>
</div>

<div class="dim">索引文件：<a href="./Packages">Packages</a> · <a href="./Release">Release</a></div>
</body></html>`;
fs.writeFileSync(path.join(ROOT, "index.html"), html);

process.stdout.write(`✓ ${debs.length} 个包\n`);
for (const file of debs) process.stdout.write(`   ${file}\n`);
process.stdout.write(`✓ Packages (${packagesBuf.length} B) / Packages.gz / Release / index.html\n`);
process.stdout.write(`  源地址：${BASE}\n`);
