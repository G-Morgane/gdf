/**
 * Decoupe une planche d'icones de metiers peintes (dessins de forme libre sur fond blanc) en WebP detoures pour le site.
 * Le blanc relie au bord devient transparent ; les lignes sont trouvees par les bandes vides, puis dans chaque ligne
 * les plus grosses taches de dessin, auxquelles se rattachent les petits morceaux (fumee, eclats). Carre de 256 px.
 *
 * Usage : bun scripts/profession-icons.ts <planche.png|webp|jpg> <colonnes>x<lignes> <slug1,slug2,...>
 *   slugs lus de gauche a droite puis de haut en bas (professionSlug : alchimie, travail-du-cuir...) ; « - » saute une case
 * Sorties : public/metiers/<slug>.webp, et scripts/art/metiers-apercu.html (planche de controle)
 * Planche actuelle : scripts/art/metiers-planche.webp
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { extname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

const OUT = join(import.meta.dir, '..', 'public', 'metiers')
const SIZE = 256

const [src, grid, list] = process.argv.slice(2)
if (!src || !grid || !list) { console.error('Usage : bun scripts/profession-icons.ts <planche> <cols>x<lignes> <slug1,slug2,...>'); process.exit(1) }
const [cols, rows] = grid.split('x').map(Number) as [number, number]
const slugs = list.split(',').map(s => s.trim())
if (slugs.length !== cols * rows) throw new Error(`${slugs.length} noms pour ${cols * rows} cases`)

const mime = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' }[extname(src).toLowerCase()]
if (!mime) throw new Error('Format de planche non gere (png, webp, jpg)')
const dataUrl = `data:${mime};base64,${readFileSync(src).toString('base64')}`

const work = join(tmpdir(), `metiers-decoupe-${process.pid}`)
mkdirSync(work, { recursive: true })
const page = join(work, 'decoupe.html')
writeFileSync(page, `<html><body><pre id="o">attente</pre><script>
const COLS = ${cols}, ROWS = ${rows}, SIZE = ${SIZE};
// Fond clair relie au bord -> transparent (diffusion), liseré adouci
function detoure(x, W, H) {
  const im = x.getImageData(0, 0, W, H), d = im.data;
  const light = k => { const r = d[k], g = d[k + 1], b = d[k + 2]; if (d[k + 3] < 24) return true; return Math.min(r, g, b) > 232 && Math.max(r, g, b) - Math.min(r, g, b) < 26 };
  const seen = new Uint8Array(W * H), stack = [];
  for (let i = 0; i < W; i++) stack.push(i, (H - 1) * W + i);
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const p = stack.pop();
    if (seen[p] || !light(p * 4)) continue;
    seen[p] = 1; d[p * 4 + 3] = 0;
    const px = p % W;
    if (px > 0) stack.push(p - 1); if (px < W - 1) stack.push(p + 1);
    if (p >= W) stack.push(p - W); if (p < W * (H - 1)) stack.push(p + W);
  }
  for (let p = W; p < W * (H - 1); p++) {
    if (seen[p]) continue;
    const n = seen[p - 1] + seen[p + 1] + seen[p - W] + seen[p + W];
    if (n) d[p * 4 + 3] = 255 - n * 55;
  }
  x.putImageData(im, 0, 0);
  return seen;
}
// Plages occupees d'un profil (nombre de pixels de dessin) : on garde les n plus larges, dans l'ordre
function bands(profile, want, minGap) {
  const out = []; let start = -1, gap = 0;
  for (let i = 0; i < profile.length; i++) {
    if (profile[i] > 0) { if (start < 0) start = i; gap = 0 }
    else if (start >= 0 && ++gap > minGap) { out.push([start, i - gap]); start = -1; gap = 0 }
  }
  if (start >= 0) out.push([start, profile.length - 1]);
  // Fusion des petits morceaux (fumee, eclats) avec la plage la plus proche jusqu'a en avoir le bon nombre
  while (out.length > want) {
    let k = 0; for (let i = 1; i < out.length; i++) if (out[i][1] - out[i][0] < out[k][1] - out[k][0]) k = i;
    const left = k > 0 ? out[k][0] - out[k - 1][1] : Infinity, right = k < out.length - 1 ? out[k + 1][0] - out[k][1] : Infinity;
    const j = left <= right ? k - 1 : k + 1;
    const a = Math.min(k, j); out.splice(a, 2, [out[a][0], out[a + 1][1]]);
  }
  if (out.length !== want) throw new Error('plages trouvees ' + out.length + ' au lieu de ' + want);
  return out;
}
const img = new Image();
img.onload = () => {
  try {
    const W = img.naturalWidth, H = img.naturalHeight;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const seen = detoure(x, W, H);
    const rowP = new Array(H).fill(0);
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (!seen[y * W + i]) rowP[y]++;
    const rr = bands(rowP.map(v => v > 2 ? v : 0), ROWS, 6);
    // Taches de dessin (pixels opaques relies, 8-voisins) : etiquette, aire et boite de chacune
    const lab = new Int32Array(W * H).fill(-1), blobs = [];
    for (let p0 = 0; p0 < W * H; p0++) {
      if (seen[p0] || lab[p0] >= 0) continue;
      const id = blobs.length, b = { id, n: 0, x0: W, y0: H, x1: 0, y1: 0 }, st = [p0]; lab[p0] = id;
      while (st.length) {
        const q = st.pop(), qx = q % W, qy = (q - qx) / W;
        b.n++; if (qx < b.x0) b.x0 = qx; if (qx > b.x1) b.x1 = qx; if (qy < b.y0) b.y0 = qy; if (qy > b.y1) b.y1 = qy;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = qx + dx, ny = qy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const r = ny * W + nx; if (!seen[r] && lab[r] < 0) { lab[r] = id; st.push(r) }
        }
      }
      blobs.push(b);
    }
    const out = [];
    for (const [Y0, Y1] of rr) {
      const inRow = blobs.filter(b => (b.y0 + b.y1) / 2 >= Y0 && (b.y0 + b.y1) / 2 <= Y1 && b.n > 4);
      // Les COLS plus grosses taches sont les dessins ; chaque autre morceau rejoint le dessin dont la boite est la plus proche
      const seeds = [...inRow].sort((p, q) => q.n - p.n).slice(0, COLS).sort((p, q) => p.x0 - q.x0);
      if (seeds.length !== COLS) throw new Error('dessins trouves ' + seeds.length + ' au lieu de ' + COLS);
      const groups = seeds.map(s0 => ({ ids: new Set([s0.id]), x0: s0.x0, y0: s0.y0, x1: s0.x1, y1: s0.y1 }));
      const dist = (b, g) => Math.hypot(Math.max(0, g.x0 - b.x1, b.x0 - g.x1), Math.max(0, g.y0 - b.y1, b.y0 - g.y1));
      for (const b of inRow) {
        if (seeds.includes(b)) continue;
        let best = groups[0], bd = Infinity;
        for (const g of groups) { const dd = dist(b, g); if (dd < bd) { bd = dd; best = g } }
        best.ids.add(b.id); best.x0 = Math.min(best.x0, b.x0); best.y0 = Math.min(best.y0, b.y0); best.x1 = Math.max(best.x1, b.x1); best.y1 = Math.max(best.y1, b.y1);
      }
      for (const g of groups) {
        const { x0, y0, x1, y1 } = g;
        const s = Math.max(x1 - x0, y1 - y0) * 1.04, sx = (x0 + x1) / 2 - s / 2, sy = (y0 + y1) / 2 - s / 2;
        // Seulement les pixels des taches de ce dessin (un voisin qui deborde dans le carre est efface)
        const piece = x.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
        for (let yy = 0; yy <= y1 - y0; yy++) for (let xx = 0; xx <= x1 - x0; xx++) {
          const r = (y0 + yy) * W + x0 + xx, l = lab[r];
          // Liseré (pixel adouci du fond) : garde s'il touche une tache du dessin
          const mine = l >= 0 ? g.ids.has(l) : [r - 1, r + 1, r - W, r + W].some(k => lab[k] >= 0 && g.ids.has(lab[k]));
          if (!mine) piece.data[(yy * (x1 - x0 + 1) + xx) * 4 + 3] = 0;
        }
        const m = document.createElement('canvas'); m.width = m.height = Math.ceil(s);
        m.getContext('2d').putImageData(piece, Math.round(x0 - sx), Math.round(y0 - sy));
        const f = document.createElement('canvas'); f.width = f.height = SIZE;
        const fx = f.getContext('2d'); fx.imageSmoothingQuality = 'high'; fx.drawImage(m, 0, 0, SIZE, SIZE);
        out.push({ webp: f.toDataURL('image/webp', 0.92), box: [x0, y0, x1, y1] });
      }
    }
    document.getElementById('o').textContent = JSON.stringify({ W, H, out });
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
if (!m || !m[1]!.startsWith('{')) throw new Error(`Decoupe echouee : ${m?.[1] ?? dom.slice(0, 200)}`)
const res: { W: number, H: number, out: { webp: string, box: number[] }[] } = JSON.parse(m[1]!.replaceAll('&amp;', '&'))

mkdirSync(OUT, { recursive: true })
const cards: string[] = []
res.out.forEach((t, i) => {
  const slug = slugs[i]!
  if (slug === '-') return
  writeFileSync(join(OUT, `${slug}.webp`), Buffer.from(t.webp.split(',')[1]!, 'base64'))
  cards.push(`<figure><img src="../../public/metiers/${slug}.webp"><figcaption>${slug}</figcaption></figure>`)
  console.log(`${slug}.webp  <- case ${i + 1} (${t.box.join(', ')})`)
})
writeFileSync(join(import.meta.dir, 'art', 'metiers-apercu.html'), `<!doctype html><meta charset="utf-8"><style>body{display:flex;flex-wrap:wrap;gap:12px;background:#d9b98a;font:14px sans-serif}figure{margin:0;text-align:center}img{width:128px;height:128px;background:#c9a676;border-radius:8px}</style>${cards.join('')}`)
