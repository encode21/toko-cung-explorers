// node --import tsx scripts/render-visual-comparison.mjs /path/to/gallery
// Matching front/back PNG sheets in acuan/, before/, after/. Never infer
// a visual pass from geometry alone, use reviewed metrics if supplied.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { availableStyles, references, slots } from "../tests/fixtures/collections/queue.mjs";
import { garmentVariant } from "../src/identity/garment-variants.ts";
const root = resolve(process.argv[2]);
const read = (file) =>
  existsSync(join(root, file)) ? JSON.parse(readFileSync(join(root, file), "utf8")) : null;
const review = read("ukur/pasangan.json") ?? [];
const number = (n, d = 1) => n.toLocaleString("id-ID", { maximumFractionDigits: d });
const names = [
  "Basic Casual",
  "Toko Cung Starter",
  "Midnight Comet",
  "Mampang ’65",
  "Bromo Sunrise",
];
const codes = ["111", "222", "set-midnight-comet", "333", "set-bromo-sunrise"];
const notes = [
  [
    "Rib leher dan kelim kaus putih, dua saku belakang dan ukuran sepatu.",
    "Lipatan kaus merah muda, kancing di tengah dan kelim jeans lebar.",
  ],
  [
    "Letak emblem C dan kancing, garis di lengan, bintang di bawah kerah serta celana pendek.",
    "Bidang polo, kerah, tinggi pinggang, arah lipit dan lebar kaus kaki.",
  ],
  [
    "Pita lilac, garis ke manset, lipatan tudung, ruang di sisi komet, gesper kargo dan tumit ungu.",
  ],
  [
    "Nomor punggung, emblem dada, panel kancing, manset, lipatan jeans dan sepatu.",
    "Nomor punggung, saku jaket, jahitan serta kedua saku rok denim.",
  ],
  [
    "Bukaan rompi, bandana, sulaman gunung, jam kiri, sabuk, kargo selutut dan bot.",
    "Bukaan rompi, sabuk, saku kargo, lipatan celana pendek dan bot.",
  ],
];
// Rear view in a 2752×1280 production sheet. Reject frames of other sizes.
// The 88th percentile excludes small gold seams outside the strokes. Measure
// the median panel width on those same scanlines, excluding the sleeves.
async function ratio(file) {
  const {
    data,
    info: { width, height },
  } = await sharp(join(root, file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (width !== 2752 || height !== 1280) return;
  const center = 0.75 * width,
    marks = [],
    panels = [];
  for (let y = Math.round(0.22 * height); y < height * 0.405; y++) {
    const red = [],
      gold = [];
    for (let x = center - 158; x <= center + 158; x++) {
      const n = 3 * (y * width + x),
        r = data[n],
        g = data[n + 1],
        b = data[n + 2];
      if (r > 1.51 * g && r > 1.22 * b && g < 104) red.push(x);
      if (r >= 155 && g > 92 && r > b * 1.21 && g > b * 1.07 && Math.abs(x - center) < 104)
        gold.push(x);
    }
    if (red.length < 21) continue;
    const stripe = gold.filter((x) => x > red[0] && x < red.at(-1));
    if (stripe.length <= 25 || stripe.at(-1) - stripe[0] <= 68) continue;
    marks.push(stripe.at(-1) - stripe[0] + 1);
    panels.push(red.at(-1) - red[0] + 1);
  }
  if (marks.length < 50) return;
  const mark = marks.sort((a, b) => b - a)[Math.floor(marks.length * 0.12)];
  const panel = panels.sort((a, b) => a - b)[Math.floor(panels.length * 0.5)];
  return { mark, panel, value: number((100 * mark) / panel) + "%" };
}
const columns = ["Acuan asli", "Sebelum revisi", "Sesudah revisi"];
const cards = [];
const links = (file, label) =>
  existsSync(join(root, file))
    ? `<a target="_blank" rel="noopener" href="${file}">${label} ↗</a>`
    : "";
const status = (val) => (["Lulus", "Gagal"].includes(val) ? val : "Belum diuji");
for (const [idx, gender] of ["male", "female"].entries()) {
  const group = idx ? "Cewek" : "Cowok",
    label = idx ? "Wanita" : "Pria";
  const allowed = availableStyles(gender);
  for (const [i, style] of references.entries()) {
    const look = allowed.get(style);
    if (
      !look ||
      !slots.every((slot) => garmentVariant(look[slot], gender) === gender.toUpperCase())
    )
      throw Error("Missing cut " + style + " " + gender);
    const code = String(i + 1).padStart(2, "0");
    const name =
      code +
      "-" +
      style
        .split("-")
        .map((w) => w[0].toUpperCase() + w.slice(1))
        .join("-") +
      "-" +
      group;
    const paths = ["acuan", "before", "after"].map((d) => d + "/" + group + "/" + name + ".png");
    for (const file of paths)
      if (!existsSync(join(root, file))) throw Error("Missing sheet " + file);
    const rec = review.find(
      (item) =>
        item.style === style &&
        item.name === name &&
        item.gender === gender &&
        item.cut === gender.toUpperCase(),
    );
    const badges = ["Visual", "T-Pose", "Gerak", "Varian"]
      .map((v, j) => {
        const ok = status(rec?.[["visual", "pose", "gerak", "varian"][j]]);
        return `<span>${v} <b class="${ok === "Lulus" ? "ok" : "todo"}">${ok}</b></span>`;
      })
      .join("");
    const ratios = i === 3 ? await Promise.all(paths.slice(1).map(ratio)) : [];
    const result =
      ratios[0] && ratios[1]
        ? `<p class="result">Lebar angka 65 · acuan ≈ ${idx ? 67 : 65}% &nbsp; | &nbsp; ${ratios.map((m) => m.value + " (" + m.mark + "/" + m.panel + " px)").join(" → ")}</p>`
        : "";
    const png = paths
      .map(
        (path, j) =>
          `<div class="slot"><h3>${columns[j]}</h3>${["Depan", "Belakang"].map((side, k) => `<a class="photo ${k ? "rear" : "front"}" href="${path}" target="_blank" rel="noopener" aria-label="${columns[j]} · ${names[i]} ${label} · ${side}"><img decoding="async" loading="lazy" alt="${names[i]} ${label} · ${side}" src="${path}"><span>${side}</span></a>`).join("")}</div>`,
      )
      .join("");
    const key = group + "/" + name;
    const proof = [
      ...(style === "basic-casual"
        ? [
            ["Kerah.png", "Kerah dan leher"],
            ["Gerak-Kerah.jpg", "Kerah saat bergerak"],
          ]
        : []),
      ["before/" + key + "-detail.png", "Analisis awal"],
      ["after/" + key + "-detail.png", "Analisis akhir"],
      ["gerak/" + key + ".webp", "Gerak 3 sudut"],
      ["dunia/" + name + ".webp", "Mode dunia"],
      ["ruang/" + name + ".webp", "Ruang pas"],
      ["ruang/" + name + "-front.png", "Toko depan"],
      ["ruang/" + name + "-back.png", "Toko belakang"],
    ]
      .map(([f, l]) => links(f, l))
      .join("");
    const metrics = rec?.after
      ? `<details><summary>Kontur dan biaya render</summary><table><thead><tr><th>Pengukuran</th><th>Sebelum</th><th>Sesudah</th></tr></thead><tbody>
    ${["Sudut lengan (°)", "Sisi badan (%)", "Tepi lengan (%)", "Asimetri badan (%)", "Asimetri lengan (%)", "Bahu, tinjauan terpisah (%)"].map((v, n) => `<tr><td>${v}</td><td>${number(rec.before[n], 4)}</td><td>${number(rec.after[n], 4)}</td></tr>`).join("")}
    ${["Draw call karakter", "Segitiga karakter", "Mesh terlihat", "Segitiga badan dan busana"].map((v, n) => `<tr><td>${v}</td><td>${number(rec.costs[0][n])}</td><td>${number(rec.costs[1][n])}</td></tr>`).join("")}</tbody></table></details>`
      : "";
    cards.push(
      `<article data-profile="${gender}" data-design="${i}" id="${label}-${code}"><div class="heading"><div><small>${label} &nbsp; / &nbsp; ${codes[i]}</small><h2>${names[i]}</h2></div><div class="badges">${badges}</div></div><p>${notes[i][idx] ?? notes[i][0]}</p>${result}<div class="grid">${png}</div><div class="proof">${proof}</div>${metrics}</article>`,
    );
  }
}
const html = `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Galeri pakaian · Toko Cung World</title><link rel="icon" href="data:,">
<style>
*{box-sizing:border-box}html{background:#f3f3ef;color:#1b312f;font:15px/1.5 system-ui,sans-serif;scroll-padding-top:85px}body{margin:0}
main,header,nav>div,footer{max-width:1540px;margin:auto;width:95%}header{padding:27px 0 20px;display:flex;align-items:center;justify-content:space-between}h1,h2,h3,p{margin:0}h1{font-size:clamp(27px,3.3vw,48px);letter-spacing:-.052em;line-height:1.18}small{font-size:11px;letter-spacing:.12em;font-weight:750;text-transform:uppercase;color:#357466}header>p{max-width:32em;text-wrap:balance}nav{position:sticky;top:0;z-index:5;background:#183934;color:white;box-shadow:0 5px 16px #2039340d}nav>div,.group,.heading,.badges,.proof{display:flex;gap:8px;align-items:center;flex-wrap:wrap}nav>div{padding:10px 0;justify-content:space-between}button,select{font:inherit;font-size:13px;cursor:pointer;border:1px solid #52716d;background:none;color:inherit;border-radius:8px;font-weight:650;padding:8px 12px}option{color:#192f2e;background:white}button[aria-pressed=true],button:hover,select:hover{background:#def2ce;color:#163930;border-color:#def2ce}.group{gap:5px}
article{margin:22px 0 32px;background:white;padding:clamp(14px,1.6vw,26px);border:1px solid #dbe2dc;border-radius:17px;break-inside:avoid}
.heading{justify-content:space-between;gap:8px}h2{font-size:26px;letter-spacing:-.04em}.badges, .proof{font-size:12px;gap:10px 16px}b{font-weight:700}.ok,.todo{display:inline-block;padding:2px 6px;margin-left:3px;border-radius:5px;color:#156347;background:#dff3e9}.todo{background:#fff1c7;color:#764717}
p{font-size:14px;color:#4c5e5d;margin:5px 0 10px}.result{font-weight:650;font-variant-numeric:tabular-nums;color:#7f3e1f}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:15px 0}
.slot{border-radius:11px;background:#f2f3ef;overflow:hidden;border:1px solid #e8e8e2}.slot:last-child{background:#dff3e9;border-color:#bddacc}h3{text-align:center;font-size:14px;padding:9px}
.photo{display:block;position:relative;overflow:hidden;aspect-ratio:1.075/1;background:#fcf3f4;cursor:zoom-in}
.photo span{position:absolute;left:9px;bottom:9px;border-radius:5px;background:#fffefede;padding:3px 7px;font-size:11px;color:#424d4b;font-weight:650}
.photo img{width:200%;display:block;position:absolute;top:50%;left:50%;transform:translate(-25%,-50%);transform-origin:25% 50%}.rear img{transform:translate(-75%,-50%);transform-origin:75% 50%}.rear{border-top:2px solid white}
[data-part="upper"] img{width:365%;top:87%}[data-part="waist"] img{width:425%;top:48%}[data-part="shoe"] img{width:620%;top:-61%}
[data-angle=front] .rear,[data-angle=rear] .front,[hidden]{display:none!important}
.proof a,footer a{font-weight:680;color:#166254;text-decoration:underline;text-underline-offset:4px}summary{cursor:pointer;font-weight:650;font-size:14px;margin-top:13px}table{font-size:14px;border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}td,th{text-align:right;padding:7px;border-bottom:1px solid #dbe5e0}td:first-child,th:first-child{text-align:left}footer{padding-bottom:36px;max-width:96ch}footer p{margin:13px 0}#count{font-variant-numeric:tabular-nums;font-size:12px}
@media(max-width:1050px){header{padding:14px 0}header>p{display:none}nav>div{gap:5px}button,select{font-size:12px;padding:7px}#count{display:none}.grid{gap:5px}.badges{gap:6px}.photo span{bottom:4px;left:4px;font-size:10px}}
@media print{header,nav,.proof,footer{display:none}article{break-after:page;border:0;padding:0;margin:0}.grid{width:87%;margin:auto}p{font-size:10pt}}
</style>
<header><div><small>Toko Cung World &nbsp; / &nbsp; Studio pakaian</small><h1>Perbandingan busana</h1></div><p>Pilih desain dan potongan untuk meninjau siluet. Gunakan pembesaran yang sama pada tiga kolom atau klik gambar untuk melihat lembar asli.</p></header>
<nav><div>
<div class="group" id="gender"><button aria-pressed="true" value="all">Semua</button><button aria-pressed="false" value="male">Pria</button><button aria-pressed="false" value="female">Wanita</button></div>
<select aria-label="Desain" id="design"><option value="all">Semua desain</option>${names.map((n, i) => `<option value="${i}">${n}</option>`).join("")}</select>
<div class="group" id="angle"><button aria-pressed="true" value="both">Dua sisi</button><button aria-pressed="false" value="front">Depan</button><button aria-pressed="false" value="rear">Belakang</button></div>
<select aria-label="Pembesaran" id="part"><option value="all">Seluruh badan</option><option value="upper">Bahu dan dada</option><option value="waist">Pinggang dan saku</option><option value="shoe">Kelim dan sepatu</option></select>
<span id="count" aria-live="polite">10 pasangan</span></div></nav>
<main>${cards.join("")}</main>
<footer><h2>Cara membaca hasil</h2>
<p>Acuan asli menampilkan ilustrasi. Kedua kolom lain menggunakan model produksi dengan kamera yang sama. Wajah, rambut dan perbandingan panjang tubuh mengikuti karakter game. Status visual berasal dari peninjauan gambar per pasangan. Detail jahitan sepatu dan lipatan kecil disederhanakan.</p>
<p>Analisis memperlihatkan tampak serong, siluet, UV tanpa cahaya, jaring dan penyinaran berbeda. Batas arah lengan 1°. Batas sisi lurus dan asimetri 1%. Lengkungan pangkal bahu dinilai terpisah. Pada tampilan ruang pas dan dunia, baris dari atas memperlihatkan diam, jalan, dan lari.</p>
<p>Angka 65 diukur pada baris yang memotong kedua digit di dalam panel marun. Lebar motif memakai persentil ke-88 dan lebar panel memakai median baris yang sama. Persentase ini hanya mengukur ukuran motif. Nilai acuan merupakan perkiraan dari paket.</p>
<p>${links("ukur/pasangan.json", "Hasil per pasangan")} &nbsp; ${links("ukur/results.json", "Gerak dan WebGL")} &nbsp; ${links("ukur/biaya.json", "Waktu ganti pakaian")} &nbsp; ${links("Validasi.md", "Catatan validasi")}</p></footer>
<script>
const find=s=>document.querySelector(s),main=find('main');
function render(){
 const g=find('#gender [aria-pressed=true]').value,d=find('#design').value;
 main.dataset.angle=find('#angle [aria-pressed=true]').value;
 main.dataset.part=find('#part').value;
 let n=0;
 for(const e of document.querySelectorAll('article')){
 e.hidden=(g!=='all'&&g!==e.dataset.profile)||(d!=='all'&&d!==e.dataset.design);
 if(!e.hidden)n++;
 }
 find('#count').textContent=n+' pasangan'
}
for(const b of document.querySelectorAll('button'))b.onclick=()=>{
 for(const other of b.parentElement.children)other.setAttribute('aria-pressed',String(b===other));
 render();
 if(b.parentElement.id==='gender')main.scrollIntoView()
};
find('#part').onchange=render;find('#design').onchange=()=>{render();main.scrollIntoView()};render();
</script></html>`;
writeFileSync(join(root, "Galeri.html"), html);
