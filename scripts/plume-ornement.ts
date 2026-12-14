/**
 * Convertit un ornement d'angle peint (PNG ou WebP deja transparent, en forme de L) en TGA carre pour Plume.
 * L'image est centree dans un carre transparent, puis reduite. Le script mesure ou se croisent les deux tiges (la colonne
 * et la ligne les plus remplies) et affiche ce point en fraction du carre : c'est le fx, fy a reporter dans Ornements.lua.
 *
 * Usage : bun scripts/plume-ornement.ts <image> <fichier> [--taille=256 | --taille=512x64] [--rogne]
 * Exemple : bun scripts/plume-ornement.ts aile.png ornement-aile
 * --rogne : recadre d'abord sur la partie opaque (pour un element isole au milieu d'une grande image : bouclier, gemme...)
 * --taille=512x64 : texture non carree (puissance de 2 de chaque cote) : l'image y est centree a la bonne proportion
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

const OUT = join(import.meta.dir, '..', 'addon', 'Plume')
const args = process.argv.slice(2)
const [TW, TH] = (args.find(a => a.startsWith('--taille='))?.slice(9) ?? '256').split('x').map(Number).concat([NaN]).map((v, i, l) => i === 1 && Number.isNaN(v) ? l[0]! : v) as [number, number]
if (![TW, TH].every(v => [32, 64, 128, 256, 512].includes(v))) throw new Error('--taille : 32 a 512, ou LxH (puissances de 2)')
const ROGNE = args.includes('--rogne')
const [src, file] = args.filter(a => !a.startsWith('--'))
if (!src || !file) { console.error('Usage : bun scripts/plume-ornement.ts <image> <fichier> [--taille=256]'); process.exit(1) }
const mime = { '.png': 'image/png', '.webp': 'image/webp' }[extname(src).toLowerCase()]
if (!mime) throw new Error('Format non gere (png, webp)')

const work = join(tmpdir(), `plume-ornement-${process.pid}`)
mkdirSync(work, { recursive: true })
const page = join(work, 'o.html')
writeFileSync(page, `<html><body><pre id="o">attente</pre><script>
const TW = ${TW}, TH = ${TH}, ROGNE = ${ROGNE};
const img = new Image();
img.onload = () => {
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const cx = c.getContext('2d'); cx.drawImage(img, 0, 0);
  let x0 = 0, y0 = 0, W = c.width, H = c.height;
  if (ROGNE) {
    const d = cx.getImageData(0, 0, W, H).data; let l = W, t = H, r = 0, b = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 64) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y) }
    x0 = l; y0 = t; W = r - l + 1; H = b - t + 1;
  }
  // Cadre a la proportion de la texture, l'image centree dedans
  const SW = Math.max(W, H * TW / TH), SH = SW * TH / TW;
  const a = cx.getImageData(x0, y0, W, H).data;
  const col = new Array(W).fill(0), row = new Array(H).fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[(y * W + x) * 4 + 3] > 128) { col[x]++; row[y]++ }
  const centre = (v) => { const m = Math.max(...v); let s = 0, n = 0; v.forEach((k, i) => { if (k >= m * .9) { s += i; n++ } }); return s / n };
  const ox = (SW - W) / 2, oy = (SH - H) / 2;
  const fx = (centre(col) + ox) / SW, fy = (centre(row) + oy) / SH;
  const f = document.createElement('canvas'); f.width = TW; f.height = TH;
  const fc = f.getContext('2d'); fc.imageSmoothingQuality = 'high';
  fc.drawImage(c, x0, y0, W, H, ox * TW / SW, oy * TH / SH, W * TW / SW, H * TH / SH);
  const p = fc.getImageData(0, 0, TW, TH).data;
  let b = ''; for (let i = 0; i < p.length; i += 8192) b += String.fromCharCode.apply(null, p.subarray(i, i + 8192));
  document.getElementById('o').textContent = JSON.stringify({ px: btoa(b), png: f.toDataURL('image/png'), fx, fy });
};
img.onerror = () => { document.getElementById('o').textContent = 'ERREUR image illisible' };
img.src = ${JSON.stringify(`data:${mime};base64,${readFileSync(src).toString('base64')}`)};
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
if (!m || !m[1]!.startsWith('{')) throw new Error(`Conversion echouee : ${m?.[1] ?? dom.slice(0, 200)}`)
const r: { px: string, png: string, fx: number, fy: number } = JSON.parse(m[1]!.replaceAll('&amp;', '&'))

const rgba = Buffer.from(r.px, 'base64')
const h = Buffer.alloc(18)
h[2] = 2; h.writeUInt16LE(TW, 12); h.writeUInt16LE(TH, 14); h[16] = 32; h[17] = 0x28
const px = Buffer.alloc(rgba.length)
for (let i = 0; i < rgba.length; i += 4) { px[i] = rgba[i + 2]!; px[i + 1] = rgba[i + 1]!; px[i + 2] = rgba[i]!; px[i + 3] = rgba[i + 3]! }
writeFileSync(join(OUT, 'Icons', `${file}.tga`), Buffer.concat([h, px]))
mkdirSync(join(OUT, 'art'), { recursive: true })
writeFileSync(join(OUT, 'art', `${file}.png`), Buffer.from(r.png.split(',')[1]!, 'base64'))
const keep = join(OUT, 'art', `${file}-source${extname(src)}`)
if (!existsSync(keep)) copyFileSync(src, keep)
console.log(`${file}.tga (${TW}x${TH}) : croisement des tiges fx = ${r.fx.toFixed(3)}, fy = ${r.fy.toFixed(3)}`)
