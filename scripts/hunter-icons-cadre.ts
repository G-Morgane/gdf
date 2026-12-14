/**
 * Prepare un element de decor de forme allongee (cadre, bandeau) pour l'addon ChasseurIcones.
 * Tout le blanc devient transparent, y compris a l'interieur du cadre, avec un bord adouci. Le dessin est recadre
 * sur ses pixels visibles puis etire dans une texture 1024x256 (le jeu veut des cotes en puissances de 2) :
 * l'addon le reaffiche avec ses vraies proportions, donnees en sortie.
 *
 * Usage : bun scripts/hunter-icons-cadre.ts <image.png|webp|jpg> <fichier> [--largeur=1024] [--hauteur=256]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { extname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

const OUT = join(import.meta.dir, '..', 'addon', 'ChasseurIcones')
const args = process.argv.slice(2)
const opt = (k: string, d: number) => Number(args.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d)
const TW = opt('largeur', 1024), TH = opt('hauteur', 256)
for (const v of [TW, TH]) if (![64, 128, 256, 512, 1024, 2048].includes(v)) throw new Error('largeur et hauteur : puissances de 2')
const [src, name] = args.filter(a => !a.startsWith('--'))
if (!src || !name) { console.error('Usage : bun scripts/hunter-icons-cadre.ts <image> <fichier>'); process.exit(1) }
const mime = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' }[extname(src).toLowerCase()]
if (!mime) throw new Error('Format non gere (png, webp, jpg)')
const dataUrl = `data:${mime};base64,${readFileSync(src).toString('base64')}`

const work = join(tmpdir(), `chasseur-cadre-${process.pid}`)
mkdirSync(work, { recursive: true })
const page = join(work, 'cadre.html')
writeFileSync(page, `<html><body><pre id="o">attente</pre><script>
const TW = ${TW}, TH = ${TH};
const img = new Image();
img.onload = () => {
  try {
    const W = img.naturalWidth, H = img.naturalHeight;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const im = x.getImageData(0, 0, W, H), d = im.data;
    // Blanc (peu colore et tres clair) -> transparent ; entre 205 et 240 de clarte, transparence progressive
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let p = 0; p < W * H; p++) {
      const k = p * 4, r = d[k], g = d[k + 1], b = d[k + 2];
      const lo = Math.min(r, g, b), sat = Math.max(r, g, b) - lo;
      let a = 255;
      if (sat < 40) a = lo >= 240 ? 0 : lo > 205 ? Math.round(255 * (240 - lo) / 35) : 255;
      d[k + 3] = Math.min(d[k + 3], a);
      if (d[k + 3] > 40) { const px = p % W, py = (p - px) / W; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py }
    }
    x.putImageData(im, 0, 0);
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const f = document.createElement('canvas'); f.width = TW; f.height = TH;
    const fx = f.getContext('2d'); fx.imageSmoothingQuality = 'high';
    fx.drawImage(c, x0, y0, bw, bh, 0, 0, TW, TH);
    const p = fx.getImageData(0, 0, TW, TH).data;
    let s = ''; for (let k = 0; k < p.length; k += 8192) s += String.fromCharCode.apply(null, p.subarray(k, k + 8192));
    // Apercu aux vraies proportions
    const v = document.createElement('canvas'); v.width = 800; v.height = Math.round(800 * bh / bw);
    v.getContext('2d').drawImage(c, x0, y0, bw, bh, 0, 0, v.width, v.height);
    document.getElementById('o').textContent = JSON.stringify({ px: btoa(s), png: v.toDataURL('image/png'), box: [x0, y0, bw, bh] });
  } catch (e) { document.getElementById('o').textContent = 'ERREUR ' + e.message }
};
img.onerror = () => { document.getElementById('o').textContent = 'ERREUR image illisible' };
img.src = ${JSON.stringify(dataUrl)};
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
if (!m || !m[1]!.startsWith('{')) throw new Error(`Echec : ${m?.[1] ?? dom.slice(0, 200)}`)
const r: { px: string, png: string, box: number[] } = JSON.parse(m[1]!.replaceAll('&amp;', '&'))

const rgba = Buffer.from(r.px, 'base64')
const h = Buffer.alloc(18)
h[2] = 2; h.writeUInt16LE(TW, 12); h.writeUInt16LE(TH, 14); h[16] = 32; h[17] = 0x28
const px = Buffer.alloc(rgba.length)
for (let i = 0; i < rgba.length; i += 4) { px[i] = rgba[i + 2]!; px[i + 1] = rgba[i + 1]!; px[i + 2] = rgba[i]!; px[i + 3] = rgba[i + 3]! }
writeFileSync(join(OUT, 'Icons', `${name}.tga`), Buffer.concat([h, px]))
mkdirSync(join(OUT, 'art'), { recursive: true })
writeFileSync(join(OUT, 'art', `${name}.png`), Buffer.from(r.png.split(',')[1]!, 'base64'))
const [, , bw, bh] = r.box as [number, number, number, number]
console.log(`${name}.tga  ${TW}x${TH}, dessin ${bw}x${bh} (proportions ${(bw / bh).toFixed(3)})`)
