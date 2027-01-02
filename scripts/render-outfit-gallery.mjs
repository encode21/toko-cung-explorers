// Usage: node scripts/render-outfit-gallery.mjs /path/to/Galeri.html
// Place the generated document beside before/, after/, mixes0/ and mixes1/.
import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { existsSync } from "node:fs";
import sharp from "sharp";
import { canWear } from "../src/identity/garment-variants.ts";
import { mixCodes, references } from "../tests/fixtures/collections/queue.mjs";
const sheets = [
  ["01-Basic-Casual", "Basic Casual", "111"],
  ["02-Toko-Cung-Starter", "Toko Cung Starter", "222"],
  ["03-Midnight-Comet", "Midnight Comet", "set-midnight-comet"],
  ["04-Mampang-65", "Mampang ’65", "333"],
  ["05-Bromo-Sunrise", "Bromo Sunrise", "set-bromo-sunrise"],
  ["06-Gloomy", "Gloomy Teenager", "set-gloomy"],
  ["07-Oasis", "Oasis Fantasi", "set-oasis"],
  ["08-Forest", "Anak Hutan", "set-forest"],
  ["09-Senja", "Senja", "444"],
  ["10-Awan", "Awan", "555"],
  ["11-Stock", "Potongan netral", "000"],
  ["12-001", "Netral + sepatu Basic Casual", "001"],
  ["13-Lensa", "Lensa", "666"],
  ["14-Arsa", "Set Arsa", "set-arsa"],
];
const matrix = ["male", "female"].map((gender) => {
  const mixes = mixCodes(gender);
  const candidates = process.argv.includes("--all-outfits")
    ? sheets
    : sheets.slice(0, references.length);
  const designs = candidates.filter(([, , id]) =>
    id.startsWith("set-") ? canWear(id, gender) : mixes.includes(id),
  );
  if (designs.length < references.length) throw Error("Missing primary " + gender + " variants");
  return { mixes, designs };
});
const parts = [
  [
    "Atasan",
    "Kaus netral",
    "Kaos Basic Casual",
    "Polo Toko Cung Starter",
    "Jaket Mampang 65",
    "Blus Rajut Senja",
    "Rajut Awan",
    "Blazer Lensa",
  ],
  [
    "Bawahan",
    "Celana netral",
    "Jeans Basic Casual",
    "Bawahan Toko Cung Starter",
    "Denim Mampang 65",
    "Rok Lipit Senja",
    "Rok Lilit Awan",
    "Celana Lensa",
  ],
  [
    "Alas kaki",
    "Sepatu netral",
    "Sepatu Basic Casual",
    "Sepatu Toko Cung Starter",
    "Sepatu Mampang 65",
    "Bot Kulit Senja",
    "Sandal Hak Awan",
    "Sepatu Hak Lensa",
  ],
];
const angles = [
  "Depan",
  "Samping",
  "Tiga perempat",
  "Atas",
  "Bahu · tekstur",
  "Bahu · tanpa cahaya",
  "Siluet",
  "Jaringan mesh",
  "Cahaya kiri",
  "Cahaya kanan",
  "Sudut atas",
  "Bahu belakang",
];
// Optional small previews keep the mobile page from decoding all large sheets per tab.
// Rendering the gallery before the images arrive still works via relative image paths.
const destination = process.argv[2] ?? "Galeri.html";
const motion = existsSync(
  join(dirname(destination), "Gerak/pria_stock_Run_adult_regular_default_1_none_no.png"),
);
const thumbs = {};
for (const [index, gender] of ["Cowok", "Cewek"].entries()) {
  for (const [file] of matrix[index].designs) {
    const key = "after/" + gender + "/" + file + "-" + gender + ".png";
    const img = sharp(join(dirname(destination), key));
    const meta = await img.metadata().catch(() => null);
    if (!meta) continue;
    const width = Math.round(meta.width / 4.22),
      height = Math.round(width / 1.25);
    const bytes = await img
      .extract({
        left: Math.round(meta.width * 0.25 - width * 0.5),
        top: Math.round(height * 0.11),
        width,
        height,
      })
      .resize(230)
      .webp({ quality: 86 })
      .toBuffer();
    thumbs[key] = "data:image/webp;base64," + bytes.toString("base64");
  }
}
const html = String.raw`<!doctype html>
<html lang="id">
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Ruang pas · Toko Cung World</title>
<style>
:root{--ink:#202529;--quiet:#616966;--line:#dddfdb;--green:#0e6459;--wash:#e2f1ea;--paper:#f8f8f5;--gap:clamp(10px,1.5vw,24px);color-scheme:light}
*{box-sizing:border-box}body{margin:0;font:500 14px/1.35 "Avenir Next",Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:var(--ink);background:var(--paper)}
[hidden]{display:none!important}
button,select,a{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
button,select{border:none;background:none;padding:0}
button,a,.flex{display:flex;align-items:center;justify-content:center;gap:8px}
button,select{transition:border-color .1s}
button:hover,select:hover{background:#eceee8}
button:focus-visible,select:focus-visible,a:focus-visible{outline:3px solid #dd6e35;outline-offset:2px}
button:disabled,select:disabled{opacity:.4;cursor:default}
svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.bar,main{width:min(95%,1640px);margin:auto}
header{background:#fff;border-bottom:1px solid var(--line)}
.bar,.strip,.row,figcaption,footer{display:flex;align-items:center;gap:var(--gap);justify-content:space-between}
.bar{padding:0 2px;min-height:clamp(56px,8vh,80px)}
.logo{display:flex;align-items:center;gap:11px;font-size:19px;letter-spacing:-.6px;font-weight:700;line-height:1.16}
.logo small{display:block;font-size:10px;letter-spacing:1.4px;font-weight:700;text-transform:uppercase;color:var(--quiet)}
.mark{background:var(--green);color:white;border-radius:12px;width:41px;height:41px;display:grid;place-items:center}
.mark svg{width:27px;height:27px}
nav{display:flex;align-self:stretch;gap:24px}
nav button{font-size:14px;font-weight:650;position:relative;color:#5e6262;padding:0 6px}
nav button[aria-pressed=true]{color:var(--green)}
nav button[aria-pressed=true]::after{content:"";position:absolute;inset:auto 0 -1px;height:3px;background:var(--green);border-radius:3px}
nav button:hover{background:transparent;color:var(--green)}
.switch{display:flex;border-radius:11px;padding:4px;background:#f1f2ee;gap:3px}
.switch button{font-size:13px;padding:7px 18px;border-radius:8px;font-weight:650;color:var(--quiet)}
.switch button[aria-pressed=true]{color:white;background:var(--green);box-shadow:0 1px 2px #0001}
.strip{margin:clamp(14px,3vh,34px) auto}
.strip .flex{justify-content:flex-start}
.icon,select,.outline,.file{border:1px solid #d6d9d5;background:white;border-radius:10px;height:38px;font-size:13px;font-weight:600}
.icon{width:38px;flex:none}
select{padding:0 12px;max-width:100%}
.outline,.file{padding:0 14px;white-space:nowrap}
.outline[aria-pressed=true]{background:var(--wash);border-color:#acd4c8;color:var(--green)}
.heading{min-width:0;position:relative}
.heading select{position:absolute;inset:0;opacity:0;height:100%;width:100%}
.heading:focus-within{outline:2px solid var(--green);outline-offset:1px}
h1{margin:0;font-size:clamp(21px,2.1vw,34px);font-weight:650;letter-spacing:-.8px;line-height:1.15;white-space:nowrap}
.eyebrow{font-size:11px;font-weight:700;text-transform:uppercase;color:var(--green);letter-spacing:1.6px;margin-bottom:5px}
.pager{display:flex;gap:6px}
#pieces{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;flex:1;max-width:970px}
#pieces label{min-width:0;font-size:11px;font-weight:650;color:var(--quiet)}
#pieces select{width:100%;display:block;margin-top:4px;color:var(--ink);text-overflow:ellipsis}
.compare{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--gap)}
figure{margin:0;border:1px solid var(--line);border-radius:18px;overflow:hidden;background:white;box-shadow:0 2px 4px #272e2710}
figcaption{padding:10px 15px}
.badge{font-weight:700;font-size:14px;display:flex;align-items:center;gap:8px}
.badge::before{content:"";height:9px;width:9px;border-radius:100%;background:var(--dot,#969b9d)}
figure:last-child .badge{--dot:var(--green);color:var(--green)}
.expand{width:28px;height:28px;border-radius:8px}
.shot{display:block;position:relative;width:100%;aspect-ratio:2.15;overflow:hidden;cursor:zoom-in;background:#fcf3f6}
.shot:focus-visible{outline-offset:-4px}
.shot img{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none}
.shot[data-crop]{aspect-ratio:640/600;width:min(100%,55vh);margin:auto;background:#e1eaf1}
.shot[data-crop] img{position:absolute;width:400%;height:300%;max-width:none;object-fit:fill}
.shot[data-crop="-1"]{aspect-ratio:2560/1800;width:min(100%,74vh)}
.shot[data-crop="-1"] img{width:100%;height:100%;inset:0}
figure:has([data-crop]){background:#e1eaf1}
figure:has([data-crop]) figcaption{background:white}
.missing{position:absolute;inset:0;background:#fff4e2;display:grid;place-items:center;font-size:15px;font-weight:600}
.directions{display:flex;align-items:center;justify-content:center;background:#fcf3f6;padding-bottom:10px;font-size:11px;color:var(--quiet)}
.directions span{flex:1;text-align:center}
section{margin:clamp(16px,3vh,36px) 0}
.sectiontitle{display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:700;margin-bottom:10px}
.sectiontitle small,footer,#help{font-size:12px;font-weight:500;color:var(--quiet)}
#list{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:clamp(5px,.85vw,16px)}
.tile{min-width:0;display:block;border-radius:11px;text-align:left;font-size:12px;font-weight:600;color:var(--quiet)}
.photo{overflow:hidden;position:relative;display:block;aspect-ratio:1.25;border:2px solid #e8e4e3;background:#fbf1f5;border-radius:11px}
.photo img{position:absolute;width:422%;left:-55.5%;top:-11%;pointer-events:none}
.photo img[src^="data:"]{inset:0;width:100%;height:100%;object-fit:cover}
.tile[aria-pressed=true] .photo{border-color:var(--green)}
.tile[aria-pressed=true]{color:var(--green);font-weight:750}
.tile:hover .photo{border-color:#64a398}
.tile b{font-size:10px;font-weight:750;position:absolute;top:4px;left:4px;background:#fffc;color:var(--quiet);padding:1px 4px;border-radius:4px}
.tile[aria-pressed=true] b{background:var(--green);color:white}
.tile em{font-style:normal;display:block;margin:6px 2px 0;text-align:center;line-height:1.2;min-height:2.4em}
#details{display:flex;flex-wrap:wrap;gap:7px}
#details button{font-size:13px;border:1px solid var(--line);border-radius:8px;padding:8px 12px;background:white}
#details button[aria-pressed=true]{background:var(--green);color:white;border-color:var(--green)}
#details button:hover{border-color:var(--green)}
footer{border-top:1px solid var(--line);padding:15px 0}
footer a{text-decoration:none;color:var(--green);font-weight:650}
dialog{padding:0;position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;border:none;background:#1c2327;color:#fff}
dialog[open]{display:flex;flex-direction:column}
body:has(dialog[open]){overflow:hidden}
dialog .row{padding:10px 16px;z-index:1;flex:none;background:#192022}
dialog button,dialog a{background:#30383b!important;border-color:#465154!important;color:white}
dialog button:hover,dialog a:hover,dialog button[aria-pressed=true]{background:#0d7264!important}
dialog .switch{background:#111a1d}
.file{text-decoration:none}
#zoomport{flex:1;min-height:0;overflow:auto;display:flex;touch-action:pan-x pan-y;overscroll-behavior:contain;background:#252d2f}
#zoomport img{display:block;flex:none;margin:auto;max-width:none;user-select:none;-webkit-user-drag:none}
#mag{font-size:12px;min-width:42px;font-variant-numeric:tabular-nums;text-align:center}
#help{margin-top:14px}
@media(max-width:1060px){
 .tile em{font-size:11px} .tile b{font-size:9px;left:1px;top:1px} .outline{padding:0 10px}
 #pieces{gap:6px}select{padding:0 6px}
}
@media(max-width:860px),(max-height:600px){
 :root{--gap:10px}
 .bar,main{width:96%}.bar{min-height:46px}.logo{font-size:15px;gap:7px}.logo small{font-size:8px}.mark{height:32px;width:32px;border-radius:8px}.mark svg{height:23px;width:23px}
 nav{gap:9px}nav button{font-size:12px;gap:4px}
 .switch{padding:3px;gap:1px}.switch button{padding:6px 10px;font-size:12px}
 .strip{margin:10px auto}.icon{height:31px;width:31px}.outline,.file,select{font-size:12px;height:31px}
 .eyebrow,.sectiontitle,.tile em,dialog strong{display:none}
 h1{font-size:19px}figure{border-radius:11px}figcaption{padding:3px 9px}.expand{height:24px}.badge{font-size:12px}.directions{font-size:10px;padding-bottom:4px}
 section{margin:8px 0}.photo{border-radius:7px;aspect-ratio:1.38}
 #pieces label{font-size:10px}#pieces select{margin-top:1px}
 footer{padding:7px 0;font-size:11px}#details button{padding:5px 8px;font-size:11px}
}
@media(max-width:710px){
 .logo small,nav svg,.outline svg,footer a{display:none}
 .strip{gap:6px}.flex{gap:4px}h1{font-size:17px}.outline{padding:0 6px}.switch button{padding:5px 7px}
}
#preview a{display:block}#preview img{display:block;margin:0 auto;max-height:58vh;max-width:100%;width:auto}
#preview figure{background:#f3f4f4}#preview figcaption{background:white}
#stage{display:flex;gap:6px;align-items:center}
@media(max-width:760px){.bar nav{gap:3px}.bar nav button{padding:0 4px}}
</style>
<body>
<header><div class="bar">
 <div class="logo"><div class="mark"><svg viewBox="0 0 24 24"><path d="M8 4 2 7.4l2.5 5L7 11v9h10v-9l2.5 1.4 2.5-5L16 4c-1 4-7 4-8 0Z"/><path d="M12 10v5m-2.5-2.5h5"/></svg></div><div><small>Toko Cung World</small>Ruang pas</div></div>
 <nav aria-label="Mode"><button id="collection"><svg viewBox="0 0 24 24"><path d="M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z"/></svg>Koleksi</button><button id="mix"><svg viewBox="0 0 24 24"><path d="M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11"/><circle cx="11" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/></svg>Padu padan</button><button id="motion" ${motion ? "" : "hidden"}><svg viewBox="0 0 24 24"><circle cx="14" cy="4" r="2"/><path d="m4 12 4-5 5 1 3 4 4-1M12 9l-3 6-6 2m7-4 5 3 1 6"/></svg>Gerak</button></nav>
 <div class="switch" id="gender"><button>Cowok</button><button>Cewek</button></div>
</div></header>
<main>
 <div class="strip">
  <div class="flex">
   <div class="pager"><button id="prev" class="icon" aria-label="Sebelumnya"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button>
   <button id="next" class="icon" aria-label="Selanjutnya"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></button></div>
   <div class="heading" id="heading"><div class="eyebrow" id="counter"></div><h1 class="flex"><span id="title"></span><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></h1><select id="pick" aria-label="Pilih desain"></select></div>
  </div>
  <div id="pieces" hidden></div>
  <div class="flex" id="views"><button class="outline" id="normal">Depan &amp; belakang</button><button class="outline" id="diagnose"><svg viewBox="0 0 24 24"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/><circle cx="12" cy="12" r="4"/></svg>Diagnostik</button></div>
  <div id="stage" hidden><button class="outline">Diam</button><button class="outline">Jalan</button><button class="outline">Lari</button></div>
  <b id="code" aria-live="polite" hidden></b>
 </div>
 <div id="diagnostics" hidden><div id="details" role="group" aria-label="Pilih tampilan diagnostik"></div><p id="legend"></p></div>
 <div id="preview" hidden><figure><figcaption><b>Sesudah · Cuplikan gerak</b><span>Depan · Serong · Samping · Belakang</span></figcaption><a id="fullFrame" target="_blank" rel="noopener"><img id="pose" alt="Cuplikan animasi karakter"></a></figure></div>
 <div class="compare" id="compare"></div>
 <p id="help" hidden></p>
 <section id="shelf"><div class="sectiontitle">Semua desain <small>Gunakan ← dan → untuk berpindah</small></div><div id="list"></div></section>
 <footer><span id="note"></span><a id="jump" href="#">Periksa bahu <svg viewBox="0 0 24 24"><path d="M4 12h15m-6-6 6 6-6 6"/></svg></a></footer>
</main>
<dialog id="large" aria-label="Perbesar render">
 <div class="row"><strong id="zoomTitle"></strong><div class="switch" id="versions"><button>Sebelum</button><button>Sesudah</button></div>
 <div class="flex"><button id="less" class="icon" aria-label="Perkecil">−</button><span id="mag"></span><button id="more" class="icon" aria-label="Perbesar">+</button><button id="fit" class="outline">Pas</button></div>
 <div class="flex"><a id="file" target="_blank" rel="noopener" class="file">Buka asli</a><button id="close" class="icon" aria-label="Tutup"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div></div>
 <div id="zoomport"><img id="zoomImage" alt=""></div>
</dialog>
<script>
const thumbs=${JSON.stringify(thumbs)};
const matrix=${JSON.stringify(matrix)},parts=${JSON.stringify(parts)},angles=${JSON.stringify(angles)};
const $=id=>document.getElementById(id);
const two=n=>String(n).padStart(2,"0");
const selected=(el,on)=>el.setAttribute("aria-pressed",String(on));
const labels=["Sebelum","Sesudah"];
const people=["Cowok","Cewek"];
let moving=false, frame=2;
const motions=["basic-casual","toko-cung-starter","midnight-comet","mampang-65","bromo-sunrise","gloomy","oasis","forest","senja","awan","stock","neutral","lensa","arsa"];
let sex=0,design=1,mixed=false,mix="231",diag=false,crop=-1,zoom=1,version=0;
let sheets=matrix[sex].designs,valid=matrix[sex].mixes;
const gender=()=>people[sex];
const sheet=(i,index=design,view=diag)=>(i?"after":"before")+"/"+gender()+"/"+sheets[index][0]+"-"+gender()+(view?"-detail":"")+".png";
const source=i=>mixed?"mixes"+i+"/"+gender()+"/"+mix+".webp":sheet(i);
const name=()=>mixed?"Kombinasi "+mix:sheets[design][1];
const pager=step=>{
 if(mixed)mix=valid[(valid.indexOf(mix)+step+valid.length)%valid.length];
 else design=(design+step+sheets.length)%sheets.length;
 show();
};
$("prev").onclick=()=>pager(-1);
$("next").onclick=()=>pager(1);
$("collection").onclick=()=>{moving=false;mixed=false;diag=false;show()};
$("mix").onclick=()=>{moving=false;mixed=true;diag=false;show()};
$("normal").onclick=()=>{diag=false;show()};
$("diagnose").onclick=()=>{diag=true;crop=-1;show()};
$("jump").onclick=e=>{
 e.preventDefault();
 if(mixed){const k=sheets.findIndex(s=>s[2]===mix);if(k<0){openZoom(1);return;}design=k;mixed=false;}
 diag=true;crop=4;show();window.scrollTo(0,0);
};
$("pick").onchange=e=>{design=+e.target.value;show()};
const buttons=(id,click)=>Array.from($(id).children).forEach((btn,i)=>btn.onclick=()=>click(i));
$("motion").onclick=()=>{mixed=false;moving=true;diag=false;show()};
buttons("stage",i=>{frame=i;show()});
buttons("gender",i=>{
 const previous=sheets[design][2];
 sex=i;sheets=matrix[i].designs;valid=matrix[i].mixes;
 design=Math.max(0,sheets.findIndex(s=>s[2]===previous));
 if(!valid.includes(mix))mix=valid[0];
 rebuild();show();
});
buttons("versions",i=>{version=i;zoomSource()});
function rebuild(){
 ["pieces","pick","list"].forEach(id=>$(id).replaceChildren());
 parts.forEach(([part,...items],i)=>{
 const label=document.createElement("label");label.textContent=part;
 const field=document.createElement("select");
 items.forEach((item,v)=>{if(valid.some(code=>Number(code[i])===v))field.add(new Option(item,v))});
 field.onchange=()=>{const digits=[...mix];digits[i]=field.value;mix=digits.join("");show()};
 label.append(field);$("pieces").append(label);
});
sheets.forEach(([file,name],i)=>{
 $("pick").add(new Option(two(i+1)+" · "+name,i));
 const tile=document.createElement("button");tile.className="tile";tile.title=name;tile.setAttribute("aria-label",name);
 tile.innerHTML='<span class="photo"><img alt="" decoding="async"><b>'+file.slice(0,2)+'</b></span><em>'+name+'</em>';
 tile.onclick=()=>{design=i;show()};$("list").append(tile);
});
}
rebuild();
["Semua sudut",...angles].forEach((label,i)=>{
 const btn=document.createElement("button");btn.textContent=label;
 btn.onclick=()=>{crop=i-1;show()};$("details").append(btn);
});
const cards=labels.map((label,i)=>{
 const card=document.createElement("figure");
 card.innerHTML='<figcaption><span class="badge">'+label+'</span><button class="expand" aria-label="Perbesar '+label+'"><svg viewBox="0 0 24 24"><path d="M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7"/></svg></button></figcaption><button class="shot"><img alt=""><span class="missing" hidden>Render belum tersedia</span></button><div class="directions"><span>Depan</span><span>Belakang</span></div>';
 $("compare").append(card);
 const shot=card.querySelector(".shot"),img=shot.querySelector("img");
 const missing=shot.querySelector(".missing");
 img.onerror=()=>{missing.hidden=false};img.onload=()=>{missing.hidden=true};
 shot.onclick=card.querySelector(".expand").onclick=()=>{if(missing.hidden)openZoom(i)};
 return {shot,img,dirs:card.querySelector(".directions")};
});
function show(){
 if(!valid.includes(mix)||!sheets[design])throw Error("Invalid outfit");
 selected($("collection"),!mixed&&!moving);
 selected($("motion"),moving);
 $("stage").hidden=$("preview").hidden=!moving;
 $("compare").hidden=moving;
 if(moving){
  Array.from($("stage").children).forEach((el,i)=>selected(el,i===frame));
  $("pose").src=$("fullFrame").href="Gerak/"+(sex?"wanita":"pria")+"_"+motions[Number(sheets[design][0].slice(0,2))-1]+"_"+["Idle","Walk","Run"][frame]+"_adult_regular_default_1_none_no.png";
 }selected($("mix"),mixed);
 selected($("normal"),!diag);selected($("diagnose"),diag);
 Array.from($("gender").children).forEach((el,i)=>selected(el,i===sex));
 $("heading").hidden=$("views").hidden=$("shelf").hidden=mixed;
 $("views").hidden=moving||mixed;
 $("pieces").hidden=$("code").hidden=$("help").hidden=!mixed;
 $("diagnostics").hidden=!diag;
 $("title").textContent=name();$("counter").textContent="Desain "+two(design+1)+" / "+sheets.length;
 $("pick").value=design;
 $("code").textContent=mix;
 Array.from($("pieces").querySelectorAll("select")).forEach((el,i)=>el.value=mix[i]);
 Array.from($("list").children).forEach((tile,i)=>{
  selected(tile,i===design);
  const img=tile.querySelector("img");
  const key=sheet(1,i,false);
  if(img.dataset.key!==key){img.dataset.key=key;img.src=thumbs[key]||key;}
 });
 Array.from($("details").children).forEach((el,i)=>selected(el,i===crop+1));
 $("legend").textContent=crop<0?"Pilih satu tampilan untuk membandingkan potongan yang sama pada kedua lembar.":"Tampilan "+two(crop+1)+" / 12 · "+angles[crop];
 cards.forEach(({shot,img,dirs},i)=>{
  if(diag)shot.dataset.crop=crop;else delete shot.dataset.crop;
  dirs.hidden=diag;
  img.style.left=diag&&crop>=0?-(crop%4)*100+"%":"";
  img.style.top=diag&&crop>=0?-Math.floor(crop/4)*100+"%":"";
  const url=source(i);
  img.alt=[name(),gender(),labels[i],diag?"diagnostik":"depan dan belakang"].join(" · ");
  shot.setAttribute("aria-label","Perbesar "+img.alt);
  if(img.getAttribute("src")!==url)img.src=url;
 });
 $("help").textContent=mix==="000"?"Karakter memakai kaus berkerah bundar, celana dan sepatu netral.":mix.includes("0")?"Setiap angka nol menunjukkan potongan netral.":"Tiga angka menunjukkan pilihan atasan, bawahan dan alas kaki.";
 $("note").textContent=(mixed?"Kombinasi "+(valid.indexOf(mix)+1)+" dari "+valid.length:sheets[design][2]==="001"?"Atasan dan bawahan netral · Sepatu Basic Casual":"T-Pose · Kamera ortografis")+" · Klik gambar untuk memperbesar";
 if(moving)$("note").textContent="Cuplikan animasi setelah perbaikan · Klik untuk melihat ukuran penuh";
 $("jump").hidden=moving||diag&&crop===4;$("jump").firstChild.nodeValue=mixed&&!sheets.some(s=>s[2]===mix)?"Perbesar hasil ":"Periksa bahu ";
}
const port=$("zoomport"),big=$("zoomImage");
function size(k,x=.5,y=.5){
 const ratio=diag?2560/1800:2.15;
 zoom=Math.min(8,Math.max(1,k));
 const w=Math.min(port.clientWidth,port.clientHeight*ratio)*zoom;
 big.style.width=w+"px";big.style.height=w/ratio+"px";
 port.scrollLeft=w*x-port.clientWidth/2;port.scrollTop=w/ratio*y-port.clientHeight/2;
 $("mag").textContent=Math.round(zoom*100)+"%";$("less").disabled=zoom<=1;$("more").disabled=zoom>=8;
 port.style.cursor=zoom>1?"grab":"zoom-in";
}
function center(){return [(port.scrollLeft+port.clientWidth/2)/Math.max(port.clientWidth,big.clientWidth),(port.scrollTop+port.clientHeight/2)/Math.max(port.clientHeight,big.clientHeight)]}
function zoomSource(){
 Array.from($("versions").children).forEach((el,i)=>selected(el,i===version));
 big.src=$("file").href=source(version);big.alt=cards[version].img.alt;
}
function openZoom(i){
 version=i;$("zoomTitle").textContent=gender()+" · "+name();
 $("large").showModal();zoomSource();
 if(diag&&crop>=0)size(3.2,(crop%4+.5)/4,(Math.floor(crop/4)+.5)/3);else size(1);
}
let drag;
port.onpointerdown=e=>{if(e.pointerType!=="mouse"||e.button!==0)return;drag=[e.clientX,e.clientY,port.scrollLeft,port.scrollTop];port.setPointerCapture(e.pointerId)};
port.onpointermove=e=>{if(!drag)return;port.scrollLeft=drag[2]+drag[0]-e.clientX;port.scrollTop=drag[3]+drag[1]-e.clientY};
port.onpointerup=e=>{
 if(!drag)return;
 if(Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<4){
  const rect=big.getBoundingClientRect();
  size(zoom>=8?1:zoom*1.7,(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height);
 }
 drag=null;
};
port.onpointercancel=()=>drag=null;
$("more").onclick=()=>size(zoom*1.5,...center());$("less").onclick=()=>size(zoom/1.5,...center());
$("fit").onclick=()=>size(1);$("close").onclick=()=>$("large").close();
window.addEventListener("resize",()=>{if($("large").open)size(zoom,...center())});
window.addEventListener("keydown",e=>{
 if(e.target.tagName==="SELECT"||e.altKey||e.ctrlKey||e.metaKey)return;
 const step=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0;
 if(step){e.preventDefault();if($("large").open){version=1-version;zoomSource()}else pager(step)}
});
show();
</script>
</body></html>`;
await writeFile(destination, html);
