/**
 * Decoupe une planche d'icones peintes (grille de cases sombres sur fond clair) en TGA pour l'addon Plume.
 * Les cases sont trouvees toutes seules (profil de luminosite), rognees de quelques % pour retirer bord et coins
 * arrondis, puis reduites en 128x128. Les fichiers ecrits sont notes dans perso.json : hunter-icons.ts n'y touche plus.
 *
 * Usage : bun scripts/hunter-icons-slice.ts <planche.png|webp|jpg> <colonnes>x<lignes> <fichier1,fichier2,...>
 *   les fichiers (sans .tga, noms de SORTS.md) se lisent de gauche a droite puis de haut en bas
 * Exemple : bun scripts/hunter-icons-slice.ts planche.webp 3x2 tir-des-arcanes,morsure-de-serpent,visee,...
 *
 * --zoom=fichier:0.85 : reduit le dessin de cette case et le cale en bas (la barre d'action rogne ~8 % de chaque bord :
 *   utile quand une tete touche le haut). Le vide est rempli par la case elle-meme, agrandie et floutee. Repetable.
 * --recadre=fichier:x,y,cote : zone carree choisie a la main (pixels de la planche), pour un gros plan.
 * --grille : cases a parts egales, quand le fond entre les cases est sombre.
 * --detoure : pour un dessin de forme libre (medaillon...) sur fond blanc. Le blanc relie au bord devient transparent,
 * rien n'est rogne et le dessin est centre dans un carre. Les noms peuvent alors etre hors de la liste des sorts.
 * --cadre : icone peinte une par une avec son cadre dore, gardee entiere. Seul le fond sombre hors du cadre (relie au
 *   bord de l'image, visible dans les coins arrondis) devient transparent ; l'image est calee sur le cadre.
 * --marge=0.09 : part du cote retiree de chaque bord (0.045 par defaut) : plus large pour une planche a cadre dore.
 * --fond-sombre : planche aux cases plus claires que le fond qui les separe (fond noir au lieu de blanc).
 * --regulier : cases de la taille d'une part egale de la planche, centrees sur la detection (quand le fond la fausse) ; regler --marge.
 * --global=2:0.85 : facteurs de saturation et de luminosite appliques a toute la case (planche terne ou trop claire),
 *   avant --accord.
 * --accord=-7:1.4:1.07 : ramene les verts vers ceux des icones deja peintes (decalage de teinte en degres, facteur de
 *   saturation, facteur de luminosite), sans toucher aux autres couleurs. Mesurer d'abord l'ecart sur une decoupe brute.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

const OUT = join(import.meta.dir, '..', 'addon', 'Plume')

const args = process.argv.slice(2)
// --taille=256 : cote du TGA (puissance de 2), pour un ornement plus grand qu'une icone
const SIZE = Number(args.find(a => a.startsWith("--taille="))?.slice(9) ?? 128)
if (![64, 128, 256, 512].includes(SIZE)) throw new Error("--taille : 64, 128, 256 ou 512")
const CADRE = args.includes('--cadre')
const DETOURE = args.includes('--detoure') || CADRE
const SOMBRE = args.includes('--fond-sombre')
const REGULIER = args.includes('--regulier')
const INSET = Number(args.find(a => a.startsWith('--marge='))?.slice(8) ?? 0.045) // part du cote retiree de chaque bord
const ACCORD = (args.find(a => a.startsWith('--accord='))?.slice(9) ?? '0:1:1').split(':').map(Number)
const GLOBAL = (args.find(a => a.startsWith('--global='))?.slice(9) ?? '1:1').split(':').map(Number)
if (GLOBAL.length !== 2 || GLOBAL.some(Number.isNaN)) throw new Error('--global=saturation:luminosite, ex. 2:0.85')
if (ACCORD.length !== 3 || ACCORD.some(Number.isNaN)) throw new Error('--accord=teinte:saturation:luminosite, ex. -7:1.4:1.07')
// --grille : cases reparties a parts egales (fond sombre ou charge, que le reperage par luminosite ne voit pas)
const GRILLE = args.includes('--grille')
// --recadre=fichier:x,y,cote : zone carree choisie a la main dans la planche (en pixels), pour zoomer sur un detail
const RECADRE: Record<string, number[]> = Object.fromEntries(args.filter(a => a.startsWith('--recadre=')).map(a => { const [f, v] = a.slice(10).split(':'); return [f!, v!.split(',').map(Number)] }))
const ZOOM: Record<string, number> = Object.fromEntries(args.filter(a => a.startsWith('--zoom=')).map(a => { const [f, z] = a.slice(7).split(':'); return [f!, Number(z)] }))
const [src, grid, list] = args.filter(a => !a.startsWith('--'))
if (!src || !grid || !list) { console.error('Usage : bun scripts/hunter-icons-slice.ts <planche> <cols>x<lignes> <f1,f2,...> [--detoure]'); process.exit(1) }
const [cols, rows] = grid.split('x').map(Number) as [number, number]
const files = list.split(',').map(f => f.trim().replace(/\.tga$/, '')).filter(Boolean)
if (files.length > cols * rows) throw new Error(`${files.length} fichiers pour ${cols * rows} cases`)
const known = new Set([...readFileSync(join(OUT, 'Data.lua'), 'utf8').matchAll(/= "([^"]+)"/g)].map(m => m[1]))
for (const f of files) if (!known.has(f) && !DETOURE) throw new Error(`Fichier inconnu de Data.lua : ${f}`)

const mime = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' }[extname(src).toLowerCase()]
if (!mime) throw new Error('Format de planche non gere (png, webp, jpg)')
const dataUrl = `data:${mime};base64,${readFileSync(src).toString('base64')}`

const work = join(tmpdir(), `chasseur-decoupe-${process.pid}`)
mkdirSync(work, { recursive: true })
const page = join(work, 'decoupe.html')
writeFileSync(page, `<html><body><pre id="o">attente</pre><script>
const COLS = ${cols}, ROWS = ${rows}, SIZE = ${SIZE}, INSET = ${INSET}, DETOURE = ${DETOURE}, CADRE = ${CADRE}, SOMBRE = ${SOMBRE}, REGULIER = ${REGULIER}, GLOBAL = ${JSON.stringify(GLOBAL)}, ACCORD = ${JSON.stringify(ACCORD)}, ZOOMS = ${JSON.stringify(files.map(f => ZOOM[f] ?? 1))}, GRILLE = ${GRILLE}, RECADRES = ${JSON.stringify(files.map(f => RECADRE[f] ?? null))};
// Rend transparent le fond clair (ou deja transparent) relie au bord de l'image (remplissage par diffusion), avec un liseré adouci
function detoure(x, W, H) {
  const im = x.getImageData(0, 0, W, H), d = im.data;
  // Fond : blanc pour un dessin libre ; avec --cadre, le sombre hors du cadre dore (le cadre, clair, arrete la diffusion)
  const light = k => { const r = d[k], g = d[k + 1], b = d[k + 2]; if (d[k + 3] < 24) return true; if (CADRE) return r * .3 + g * .59 + b * .11 < 95; return Math.min(r, g, b) > 228 && Math.max(r, g, b) - Math.min(r, g, b) < 28 };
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
  // Liseré : les pixels opaques qui touchent la transparence passent a demi
  for (let p = W; p < W * (H - 1); p++) {
    if (seen[p]) continue;
    const n = seen[p - 1] + seen[p + 1] + seen[p - W] + seen[p + W];
    if (n) d[p * 4 + 3] = 255 - n * 50;
  }
  x.putImageData(im, 0, 0);
  return seen;
}
// Toute la case (--global), puis verts (feuillage, fond) ramenes vers ceux des autres icones ; poids 1 de 52 a 150 degres, fondu depuis 40 et jusqu'a 170
function accord(x, S) {
  const im = x.getImageData(0, 0, S, S), d = im.data;
  for (let k = 0; k < d.length; k += 4) {
    const r = d[k] / 255, g = d[k + 1] / 255, b = d[k + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx === mn) continue;
    const l = (mx + mn) / 2, dd = mx - mn, s = l > .5 ? dd / (2 - mx - mn) : dd / (mx + mn);
    let h = mx === r ? ((g - b) / dd + (g < b ? 6 : 0)) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h *= 60;
    const w = h < 40 || h > 170 ? 0 : h < 52 ? (h - 40) / 12 : h > 150 ? (170 - h) / 20 : 1;
    if (!w && GLOBAL[0] === 1 && GLOBAL[1] === 1) continue;
    const H = (h + ACCORD[0] * w + 360) % 360 / 360, Sa = Math.min(1, s * GLOBAL[0] * (1 + (ACCORD[1] - 1) * w)), L = Math.min(1, l * GLOBAL[1] * (1 + (ACCORD[2] - 1) * w));
    const q = L < .5 ? L * (1 + Sa) : L + Sa - L * Sa, p = 2 * L - q;
    const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p };
    d[k] = f(H + 1 / 3) * 255; d[k + 1] = f(H) * 255; d[k + 2] = f(H - 1 / 3) * 255;
  }
  x.putImageData(im, 0, 0);
}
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
    const seen = DETOURE ? detoure(x, W, H) : null;
    // Profil : luminosite, ou en detourage la part de fond (le fond transparent fait 255, le dessin moins)
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
      const p = y * W + i, k = p * 4;
      const lum = d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11, l = seen ? seen[p] * 255 : SOMBRE ? 255 - lum : lum;
      colP[i] += l / H; rowP[y] += l / W;
    }
    if (seen) {
      // Detourage : une colonne (ligne) appartient au dessin des qu'elle en contient un pixel, meme un trait fin
      const cOn = new Array(W).fill(0), rOn = new Array(H).fill(0);
      for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (!seen[y * W + i]) { cOn[i] = 1; rOn[y] = 1 }
      for (let i = 0; i < W; i++) colP[i] = cOn[i] ? 0 : 255;
      for (let y = 0; y < H; y++) rowP[y] = rOn[y] ? 0 : 255;
    }
    const even = (n, k) => Array.from({ length: k }, (_, i) => [Math.round(i * n / k), Math.round((i + 1) * n / k) - 1]);
    // Regulier : chaque case a la taille d'une part egale, centree sur la case detectee si la detection aboutit
    const recenter = (r, n, k) => { let d; try { d = runs(r, k) } catch (e) { return even(n, k) } const side = n / k; return d.map(([a, b]) => { const c = (a + b) / 2; return [Math.round(Math.max(0, c - side / 2)), Math.round(Math.min(n, c + side / 2)) - 1] }) };
    let cr = GRILLE ? even(W, COLS) : REGULIER ? recenter(colP, W, COLS) : runs(colP, COLS), rr = GRILLE ? even(H, ROWS) : REGULIER ? recenter(rowP, H, ROWS) : runs(rowP, ROWS);
    if (DETOURE) {
      // Les ornements fins debordent des plages sombres : chaque case va jusqu'au milieu des espaces voisins,
      // puis se resserre sur ses pixels opaques
      const widen = (r, n) => r.map((v, i) => [i ? (r[i - 1][1] + v[0]) >> 1 : 0, i < r.length - 1 ? (v[1] + r[i + 1][0]) >> 1 : n - 1]);
      cr = widen(cr, W); rr = widen(rr, H);
    }
    const out = []; let n = 0;
    for (const [Y0, Y1] of rr) for (const [X0, X1] of cr) {
      let sx, sy, s;
      if (DETOURE) {
        let x0 = X1, x1 = X0, y0 = Y1, y1 = Y0;
        for (let y = Y0; y <= Y1; y++) for (let i = X0; i <= X1; i++) if (!seen[y * W + i]) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y }
        s = Math.max(x1 - x0, y1 - y0) * (CADRE ? 1 : 1.02); sx = (x0 + x1) / 2 - s / 2; sy = (y0 + y1) / 2 - s / 2;
      } else {
        const side = Math.min(X1 - X0, Y1 - Y0), pad = side * (GRILLE ? INSET + .015 : INSET); // en grille, la case comprend aussi l'espace entre deux cadres
        s = side - 2 * pad; sx = (X0 + X1) / 2 - s / 2; sy = (Y0 + Y1) / 2 - s / 2;
      }
      const rc = RECADRES[n];
      if (rc) { sx = rc[0]; sy = rc[1]; s = rc[2] }
      // Reduction en deux temps, plus douce qu'un seul saut
      const m = document.createElement('canvas'); m.width = m.height = SIZE * 2;
      const mx = m.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.drawImage(c, sx, sy, s, s, 0, 0, SIZE * 2, SIZE * 2);
      const f = document.createElement('canvas'); f.width = f.height = SIZE;
      const fx = f.getContext('2d'); fx.imageSmoothingQuality = 'high'; const z = ZOOMS[n++] ?? 1;
      if (z < 1) {
        // Fond : la case agrandie et floutee ; dessus, la case reduite, calee en bas et centree
        fx.filter = 'blur(6px)'; fx.drawImage(m, -SIZE * .1, -SIZE * .1, SIZE * 1.2, SIZE * 1.2); fx.filter = 'none';
        fx.drawImage(m, SIZE * (1 - z) / 2, SIZE * (1 - z), SIZE * z, SIZE * z);
      } else fx.drawImage(m, 0, 0, SIZE, SIZE);
      if (ACCORD[0] || ACCORD[1] !== 1 || ACCORD[2] !== 1 || GLOBAL[0] !== 1 || GLOBAL[1] !== 1) accord(fx, SIZE);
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
  for (let i = 0; i < rgba.length; i += 4) { px[i] = rgba[i + 2]!; px[i + 1] = rgba[i + 1]!; px[i + 2] = rgba[i]!; px[i + 3] = rgba[i + 3]! }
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
