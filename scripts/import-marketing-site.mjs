import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// Keep this import independent of the supplied site's build tools and dependencies.
const source = process.argv[2]
  ? resolve(process.argv[2])
  : fileURLToPath(new URL("../../StrivePay-Website/dist/", import.meta.url));
const destination = fileURLToPath(new URL("../public/marketing/", import.meta.url));
const pages = ["", "solutions", "business", "pricing", "use-cases", "coverage", "contact"];
const publicRoutes = pages.filter(Boolean).join("|");
const appOrigin = "https://staging.strivepay.io";
const qrSource = "$('#qr').src='/assets/qr-'+(web?'web':'ios')+'.svg'";
const qrDestination = "$('#qr').src=web?'/api/marketing/qr':'/assets/qr-ios.svg'";

function contains(parent, child) {
  const path = relative(parent, child);
  return path === "" || (!path.startsWith(`..${sep}`) && path !== ".." && !isAbsolute(path));
}

if (contains(source, destination) || contains(destination, source)) {
  throw new Error("Source and destination must be separate, non-overlapping directories.");
}
for (const page of pages) {
  if (!existsSync(resolve(source, page, "index.html"))) {
    throw new Error(`Missing source marketing page: ${page || "/"}`);
  }
}
if (!readFileSync(resolve(source, "site.js"), "utf8").includes(qrSource)) {
  throw new Error("The source download dialog changed. Update the web QR adaptation before importing.");
}

const rootAssets = readdirSync(source, { withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(?:css|js)$/.test(entry.name))
  .map((entry) => entry.name);
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const rootAssetURLs = new RegExp(`(["'])/(${rootAssets.map(escapeRegExp).join("|")})(?=["'])`, "g");
const marketingURLs = new RegExp(`(["'])/(${publicRoutes})/(?=[?#"'])`, "g");

function adapt(text, name) {
  if (name === "site.js") text = text.replace(qrSource, qrDestination);
  return text
    .replaceAll(appOrigin, "")
    .replaceAll("/assets/", "/marketing/assets/")
    .replace(rootAssetURLs, "$1/marketing/$2")
    .replace(marketingURLs, "$1/$2");
}

let count = 0;
function copyDirectory(path = "") {
  for (const entry of readdirSync(resolve(source, path), { withFileTypes: true })) {
    const name = path ? `${path}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink()) throw new Error(`Symbolic links are not supported: ${name}`);
    if (entry.isDirectory()) {
      copyDirectory(name);
      continue;
    }
    if (!entry.isFile()) throw new Error(`Unsupported source entry: ${name}`);
    const target = resolve(destination, name);
    mkdirSync(dirname(target), { recursive: true });
    if ([".html", ".css", ".js"].includes(extname(name))) {
      writeFileSync(target, adapt(readFileSync(resolve(source, name), "utf8"), name));
    } else {
      copyFileSync(resolve(source, name), target);
    }
    count += 1;
  }
}

copyDirectory();
console.log(`Imported ${count} marketing files into ${destination}`);
console.log("Preserved all seven pages, illustrations, fonts, geography data, scripts and licences.");
console.log("Account links use this app; the web QR uses /api/marketing/qr.");
