/**
 * Musique de la machine a musique de la taverne : playlist de reprises lofi (public/radio, Opus 48 kbit/s),
 * jouees a la suite et en boucle. Les compilations d'une heure demarrent a un endroit au hasard, pour ne pas
 * toujours entendre le meme debut. Fondu a l'entree et a la sortie ; s'arrete au demontage.
 * Joue par defaut a l'arrivee sur la page : si le navigateur refuse le son avant toute interaction (regle d'autoplay),
 * la lecture part au premier clic ou a la premiere touche, n'importe ou. Le choix lecture/pause de la personne
 * est memorise : apres une pause, plus de lecture automatique aux visites suivantes.
 */

interface Track {
  title: string
  src: string
  long?: boolean // compilation d'une heure : depart au hasard
}

const TRACKS: Track[] = [
  { title: 'World of Warcraft en lofi, vol. 1', src: '/radio/wow-lofi-vol1.webm', long: true },
  { title: 'Starlight (Muse) en lofi', src: '/radio/starlight-lofi.webm' },
  { title: 'Le Seigneur des Anneaux en lofi', src: '/radio/lotr-lofi.webm', long: true },
  { title: 'Knights of Cydonia (Muse) au piano lofi', src: '/radio/knights-of-cydonia-lofi.webm' }
]

const DEFAULT_VOLUME = 0.75 // position du curseur, de 0 a 1
const VOLUME_KEY = 'gdf:taverne-volume' // reglage memorise par navigateur
const CHOICE_KEY = 'gdf:taverne-musique' // 'off' apres une pause choisie ; sinon lecture automatique
const FADE_MS = 900
const GESTURES = ['pointerdown', 'keydown', 'click', 'touchend'] as const

function wantsMusic() {
  try { return localStorage.getItem(CHOICE_KEY) !== 'off' }
  catch { return true }
}
function rememberChoice(on: boolean) {
  try { localStorage.setItem(CHOICE_KEY, on ? 'on' : 'off') }
  catch { /* stockage indisponible : le choix vaut pour la visite */ }
}

// Curseur -> volume audio : courbe au carre, plus naturelle a l'oreille qu'un reglage lineaire
const gainOf = (v: number) => v * v

function savedVolume() {
  try {
    const v = Number.parseFloat(localStorage.getItem(VOLUME_KEY) ?? '')
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : DEFAULT_VOLUME
  }
  catch {
    return DEFAULT_VOLUME
  }
}

export function useTavernMusic() {
  const playing = ref(false)
  const trackIndex = ref(0)
  const title = computed(() => TRACKS[trackIndex.value]!.title)
  const volume = ref(DEFAULT_VOLUME)
  let audio: HTMLAudioElement | undefined
  let fadeTimer: ReturnType<typeof setInterval> | undefined
  let fading = false

  // Lecture par defaut ; refusee faute d'interaction : on attend le premier geste sur la page
  function onGesture() {
    if (playing.value || !wantsMusic()) return disarmGestures()
    play().then(ok => ok && disarmGestures())
  }
  function disarmGestures() {
    for (const g of GESTURES) document.removeEventListener(g, onGesture, true)
  }
  onMounted(async () => {
    volume.value = savedVolume()
    if (!wantsMusic()) return
    if (!(await play())) for (const g of GESTURES) document.addEventListener(g, onGesture, true)
  })

  // Fondu en FADE_MS vers le volume choisi ('up', relu a chaque pas : le curseur peut bouger pendant) ou vers 0
  function fade(to: 'up' | 'down', done?: () => void) {
    clearInterval(fadeTimer)
    const a = audio!
    const start = a.volume
    const t0 = performance.now()
    fading = true
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / FADE_MS)
      const target = to === 'up' ? gainOf(volume.value) : 0
      a.volume = start + (target - start) * k
      if (k === 1) {
        clearInterval(fadeTimer)
        fading = false
        done?.()
      }
    }, 30)
  }

  function setVolume(v: number) {
    volume.value = Math.min(1, Math.max(0, v))
    try { localStorage.setItem(VOLUME_KEY, String(volume.value)) }
    catch { /* stockage indisponible : le reglage vaut pour la visite */ }
    if (audio && playing.value && !fading) audio.volume = gainOf(volume.value)
  }

  // Charge le morceau courant ; une compilation reprend a un endroit au hasard (hors des 10 dernieres minutes)
  function load() {
    const track = TRACKS[trackIndex.value]!
    const a = audio!
    a.src = track.src
    if (track.long) {
      a.addEventListener('loadedmetadata', () => {
        a.currentTime = Math.random() * Math.max(0, a.duration - 600)
      }, { once: true })
    }
  }

  function setup() {
    audio = new Audio()
    audio.preload = 'auto'
    audio.volume = 0
    // Morceau termine : le suivant enchaine directement
    audio.addEventListener('ended', () => {
      trackIndex.value = (trackIndex.value + 1) % TRACKS.length
      load()
      audio!.play().catch(() => {})
    })
    load()
  }

  // Lance la lecture ; false si le navigateur la refuse (pas encore d'interaction, fichier introuvable)
  async function play() {
    if (playing.value) return true
    if (!audio) setup()
    playing.value = true
    try {
      await audio!.play()
      fade('up')
      return true
    }
    catch {
      playing.value = false
      return false
    }
  }

  function stop() {
    if (!playing.value || !audio) return
    playing.value = false
    fade('down', () => {
      if (!playing.value) audio!.pause()
    })
  }

  // Choisit un morceau et le joue : fondu court, changement de fichier, retour du volume
  function select(index: number) {
    if (index === trackIndex.value && playing.value) return
    trackIndex.value = (index + TRACKS.length) % TRACKS.length
    if (!audio || !playing.value) {
      if (audio) load()
      play()
      return
    }
    fade('down', () => {
      load()
      audio!.play().then(() => fade('up')).catch(() => {})
    })
  }

  // Choix de la personne (panneau) : memorise pour les visites suivantes
  function toggle() {
    const on = !playing.value
    rememberChoice(on)
    if (on) play()
    else stop()
  }
  function choose(index: number) {
    rememberChoice(true)
    select(index)
  }

  onBeforeUnmount(() => {
    disarmGestures()
    clearInterval(fadeTimer)
    if (audio) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
    audio = undefined
  })

  return {
    playing: readonly(playing), title, volume: readonly(volume), trackIndex: readonly(trackIndex),
    tracks: TRACKS.map(t => t.title), toggle, next: () => choose(trackIndex.value + 1), select: choose, setVolume
  }
}
