// Builds the small, fast copies of the site photographs.
// Run: node scripts/optimize-images.mjs
// Sources live in design/photos (not served). Output goes to public/images/opt.
import { mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SRC = "design/photos";
const OUT = "public/images/opt";
const WIDTHS = [640, 960, 1448];

// The two staged scenes that show a suited adviser beside the firm's name are
// left out on purpose: a visitor could take him for one of the firm's lawyers.
const USE = ["family-1", "family-2", "family-4", "family-5", "family-7", "family-8"];

await mkdir(OUT, { recursive: true });
const files = (await readdir(SRC)).filter((f) => f.endsWith(".png") && USE.includes(path.parse(f).name));

let total = 0;
for (const file of files.sort()) {
  const name = path.parse(file).name;
  for (const w of WIDTHS) {
    const base = sharp(path.join(SRC, file)).resize({ width: w, withoutEnlargement: true });
    const avif = path.join(OUT, `${name}-${w}.avif`);
    const webp = path.join(OUT, `${name}-${w}.webp`);
    await base.clone().avif({ quality: 50, effort: 6 }).toFile(avif);
    await base.clone().webp({ quality: 76, effort: 5 }).toFile(webp);
    total += (await stat(avif)).size + (await stat(webp)).size;
  }
}

// Link-preview image: the family portrait under the firm's navy, 1200 x 630.
const veil = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#081527" stop-opacity="0.96"/>
      <stop offset="0.55" stop-color="#081527" stop-opacity="0.72"/>
      <stop offset="1" stop-color="#081527" stop-opacity="0.15"/>
    </linearGradient></defs>
    <rect width="1200" height="630" fill="url(#g)"/>
    <text x="72" y="250" font-family="Georgia, 'Times New Roman', serif" font-size="64" fill="#ffffff">Muroff, Milestone</text>
    <text x="72" y="326" font-family="Georgia, 'Times New Roman', serif" font-size="64" fill="#ffffff">&amp; Milestone</text>
    <text x="74" y="380" font-family="Arial, Helvetica, sans-serif" font-size="20" letter-spacing="6" fill="#d4b85a">ATTORNEYS AT LAW · SINCE 1980</text>
    <text x="74" y="470" font-family="Arial, Helvetica, sans-serif" font-size="28" fill="#e9edf3">Wills, trusts and real estate law in South Florida</text>
  </svg>`,
);
await sharp(path.join(SRC, "family-1.png"))
  .resize(1200, 630, { fit: "cover", position: "right" })
  .composite([{ input: veil }])
  .jpeg({ quality: 82, mozjpeg: true })
  .toFile("public/og.jpg");

console.log(`${files.length} photographs, ${WIDTHS.length} widths, ${(total / 1024).toFixed(0)} KB in all`);
