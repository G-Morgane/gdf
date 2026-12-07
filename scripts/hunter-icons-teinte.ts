/**
 * Change la teinte des verts (feuillage, fond) d'icones deja peintes, sans toucher au reste (noirs, ors, rouges...).
 * Part toujours de l'aperçu d'origine art/<fichier>.png : on peut relancer avec une autre teinte sans degradation.
 * Ecrit Icons/<fichier>.tga et art/<fichier>-teinte.png (pour comparer).
 *
 * Usage : bun scripts/hunter-icons-teinte.ts <teinte en degres> <f1,f2,...|familier>
 *   teinte : 28 orange, 45 or, 0 rouge, 200 bleu, 270 violet
 *   familier : toutes les icones de la barre du familier
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

const OUT = join(import.meta.dir, '..', 'addon', 'ChasseurIcones')
const FAMILIER = ['familier-attaque', 'familier-suivre', 'familier-reste', 'familier-defensif', 'familier-passif',
  'familier-aide', 'familier-agressif', 'grondement', 'morsure', 'griffe', 'celerite']

const [hueArg, list] = process.argv.slice(2)
const hue = Number(hueArg)
if (!list || Number.isNaN(hue)) { console.error('Usage : bun scripts/hunter-icons-teinte.ts <degres> <f1,f2,...|familier>'); process.exit(1) }
const files = list === 'familier' ? FAMILIER : list.split(',').map(f => f.trim())
const sources = files.map(f => {
  const p = join(OUT, 'art', `${f}.png`)
  if (!existsSync(p)) throw new Error(`Pas d'apercu d'origine : art/${f}.png`)
  return `data:image/png;base64,${readFileSync(p).toString('base64')}`
})

const work = join(tmpdir(), `chasseur-teinte-${process.pid}`)
mkdirSync(work, { recursive: true })
const page = join(work, 'teinte.html')
writeFileSync(page, `<html><body><pre id="o">attente</pre><script>
const SRC = ${JSON.stringify(sources)}, TARGET = ${hue};
const load = s => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = s });
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function hsl2rgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
// Poids : 1 pour les verts et jaunes-verts (52-150 degres), fondu depuis 40 et jusqu'a 170 ; les rouges restent
const weight = h => h < 40 || h > 170 ? 0 : h < 52 ? (h - 40) / 12 : h > 150 ? (170 - h) / 20 : 1;
(async () => {
  const out = [];
  for (const s of SRC) {
    const img = await load(s);
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let k = 0; k < d.length; k += 4) {
      const [h, sat, l] = rgb2hsl(d[k], d[k + 1], d[k + 2]);
      const w = weight(h) * Math.min(1, sat * 4); // les gris quasi neutres ne bougent pas
      if (!w) continue;
      let dh = ((TARGET - h + 540) % 360) - 180;
      const [r, g, b] = hsl2rgb((h + dh * w + 360) % 360, Math.min(1, sat * (1 + .7 * w)), Math.min(1, l * (1 + .12 * w)));
      d[k] = r; d[k + 1] = g; d[k + 2] = b;
    }
    x.putImageData(im, 0, 0);
    let b = ''; for (let k = 0; k < d.length; k += 8192) b += String.fromCharCode.apply(null, d.subarray(k, k + 8192));
    out.push({ w: c.width, px: btoa(b), png: c.toDataURL('image/png') });
  }
  document.getElementById('o').textContent = JSON.stringify(out);
})().catch(e => { document.getElementById('o').textContent = 'ERREUR ' + e });
</script></body></html>`)

const browser = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'
].find(existsSync)
if (!browser) throw new Error('Chrome ou Edge introuvable')
const dom = Bun.spawnSync([browser, '--headless=new', '--disable-gpu', '--virtual-time-budget=30000', '--dump-dom', pathToFileURL(page).href]).stdout.toString()
rmSync(work, { recursive: true, force: true })
const m = dom.match(/<pre id="o">([^<]*)<\/pre>/)
if (!m || !m[1]!.startsWith('[')) throw new Error(`Teinte echouee : ${m?.[1] ?? dom.slice(0, 200)}`)
const res: { w: number, px: string, png: string }[] = JSON.parse(m[1]!)

function tga(rgba: Buffer, size: number) {
  const h = Buffer.alloc(18)
  h[2] = 2; h.writeUInt16LE(size, 12); h.writeUInt16LE(size, 14); h[16] = 32; h[17] = 0x28
  const px = Buffer.alloc(rgba.length)
  for (let i = 0; i < rgba.length; i += 4) { px[i] = rgba[i + 2]!; px[i + 1] = rgba[i + 1]!; px[i + 2] = rgba[i]!; px[i + 3] = rgba[i + 3]! }
  return Buffer.concat([h, px])
}
files.forEach((f, i) => {
  const r = res[i]!
  writeFileSync(join(OUT, 'Icons', `${f}.tga`), tga(Buffer.from(r.px, 'base64'), r.w))
  writeFileSync(join(OUT, 'art', `${f}-teinte.png`), Buffer.from(r.png.split(',')[1]!, 'base64'))
  console.log(`${f}.tga  teinte ${hue} degres`)
})
