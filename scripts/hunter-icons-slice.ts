/**
 * Decoupe une planche d'icones peintes (grille de cases sombres sur fond clair) en TGA pour l'addon ChasseurIcones.
 * Les cases sont trouvees toutes seules (profil de luminosite), rognees de quelques % pour retirer bord et coins
 * arrondis, puis reduites en 128x128. Les fichiers ecrits sont notes dans perso.json : hunter-icons.ts n'y touche plus.
 *
 * Usage : bun scripts/hunter-icons-slice.ts <planche.png|webp|jpg> <colonnes>x<lignes> <fichier1,fichier2,...>
 *   les fichiers (sans .tga, noms de SORTS.md) se lisent de gauche a droite puis de haut en bas
 * Exemple : bun scripts/hunter-icons-slice.ts planche.webp 3x2 tir-des-arcanes,morsure-de-serpent,visee,...
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

const OUT = join(import.meta.dir, '..', 'addon', 'ChasseurIcones')
const SIZE = 128
const INSET = 0.045 // part du cote retiree de chaque bord

const [src, grid, list] = process.argv.slice(2)
if (!src || !grid || !list) { console.error('Usage : bun scripts/hunter-icons-slice.ts <planche> <cols>x<lignes> <f1,f2,...>'); process.exit(1) }
const [cols, rows] = grid.split('x').map(Number) as [number, number]
const files = list.split(',').map(f => f.trim().replace(/\.tga$/, '')).filter(Boolean)
if (files.length > cols * rows) throw new Error(`${files.length} fichiers pour ${cols * rows} cases`)
const known = new Set([...readFileSync(join(OUT, 'Data.lua'), 'utf8').matchAll(/= "([^"]+)"/g)].map(m => m[1]))
for (const f of files) if (!known.has(f)) throw new Error(`Fichier inconnu de Data.lua : ${f}`)

const mime = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' }[extname(src).toLowerCase()]
if (!mime) throw new Error('Format de planche non gere (png, webp, jpg)')
const dataUrl = `data:${mime};base64,${readFileSync(src).toString('base64')}`

const work = join(tmpdir(), `chasseur-decoupe-${process.pid}`)
mkdirSync(work, { recursive: true })
const page = join(work, 'decoupe.html')
writeFileSync(page, `<html><body><pre id="o">attente</pre><script>
const COLS = ${cols}, ROWS = ${rows}, SIZE = ${SIZE}, INSET = ${INSET};
// Plages sombres d'un profil de luminosite : les cases, separees par le fond clair
function runs(profile, want) {
  const sorted = [...profile].sort((a, b) => a - b);
  const cut = sorted[sorted.length - 1] * .85; // le fond clair est le plus lumineux : tout ce qui est nettement plus sombre est une case
  const out = []; let start = -1;
  profile.forEach((v, i) => { if (v < cut && start < 0) start = i; if ((v >= cut || i === profile.length - 1) && start >= 0) { out.push([start, i]); start = -1 } });
  const big = out.filter(r => r[1] - r[0] > profile.length / want / 3);
  if (big.length !== want) throw new Error('cases trouvees ' + big.length + ' au lieu de ' + want);
  return big;
}
const img = new Image();
img.onload = () => {
  try {
    const W = img.naturalWidth, H = img.naturalHeight;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, W, H).data;
    const colP = new Array(W).fill(0), rowP = new Array(H).fill(0);
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const k = (y * W + i) * 4; const l = d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11; colP[i] += l / H; rowP[y] += l / W }
    const cr = runs(colP, COLS), rr = runs(rowP, ROWS);
    const out = [];
    for (const [y0, y1] of rr) for (const [x0, x1] of cr) {
      const side = Math.min(x1 - x0, y1 - y0), pad = side * INSET, s = side - 2 * pad;
      const sx = (x0 + x1) / 2 - s / 2, sy = (y0 + y1) / 2 - s / 2;
      // Reduction en deux temps, plus douce qu'un seul saut
      const m = document.createElement('canvas'); m.width = m.height = SIZE * 2;
      const mx = m.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.drawImage(img, sx, sy, s, s, 0, 0, SIZE * 2, SIZE * 2);
      const f = document.createElement('canvas'); f.width = f.height = SIZE;
      const fx = f.getContext('2d'); fx.imageSmoothingQuality = 'high'; fx.drawImage(m, 0, 0, SIZE, SIZE);
      const p = fx.getImageData(0, 0, SIZE, SIZE).data;
      let b = ''; for (let k = 0; k < p.length; k += 8192) b += String.fromCharCode.apply(null, p.subarray(k, k + 8192));
      out.push({ px: btoa(b), png: f.toDataURL('image/png'), box: [Math.round(sx), Math.round(sy), Math.round(s)] });
    }
    document.getElementById('o').textContent = JSON.stringify(out);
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
if (!m || !m[1]!.startsWith('[')) throw new Error(`Decoupe echouee : ${m?.[1] ?? dom.slice(0, 200)}`)
const tiles: { px: string, png: string, box: number[] }[] = JSON.parse(m[1]!.replaceAll('&amp;', '&'))

function tga(rgba: Buffer) {
  const h = Buffer.alloc(18)
  h[2] = 2; h.writeUInt16LE(SIZE, 12); h.writeUInt16LE(SIZE, 14); h[16] = 32; h[17] = 0x28
  const px = Buffer.alloc(rgba.length)
  for (let i = 0; i < rgba.length; i += 4) { px[i] = rgba[i + 2]!; px[i + 1] = rgba[i + 1]!; px[i + 2] = rgba[i]!; px[i + 3] = 255 }
  return Buffer.concat([h, px])
}

mkdirSync(join(OUT, 'art'), { recursive: true })
const persoPath = join(OUT, 'perso.json')
const perso: Record<string, string> = existsSync(persoPath) ? JSON.parse(readFileSync(persoPath, 'utf8')) : {}
const sheet = basename(src)
if (!existsSync(join(OUT, 'art', sheet))) copyFileSync(src, join(OUT, 'art', sheet))
files.forEach((f, i) => {
  const t = tiles[i]!
  writeFileSync(join(OUT, 'Icons', `${f}.tga`), tga(Buffer.from(t.px, 'base64')))
  writeFileSync(join(OUT, 'art', `${f}.png`), Buffer.from(t.png.split(',')[1]!, 'base64'))
  perso[f] = sheet
  console.log(`${f}.tga  <- case ${i + 1} (x ${t.box[0]}, y ${t.box[1]}, cote ${t.box[2]})`)
})
writeFileSync(persoPath, JSON.stringify(Object.fromEntries(Object.entries(perso).sort()), null, 2) + '\n')
