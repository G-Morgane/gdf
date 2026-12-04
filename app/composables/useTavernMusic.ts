/**
 * Musique de la machine a musique de la taverne : playlist de reprises lofi (public/radio, Opus 48 kbit/s),
 * jouees a la suite et en boucle. Les compilations d'une heure demarrent a un endroit au hasard, pour ne pas
 * toujours entendre le meme debut. Fondu a l'entree et a la sortie ; l'audio ne demarre qu'au clic (regle
 * d'autoplay des navigateurs) et s'arrete au demontage.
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

const VOLUME = 0.55
const FADE_MS = 900

export function useTavernMusic() {
  const playing = ref(false)
  const trackIndex = ref(0)
  const title = computed(() => TRACKS[trackIndex.value]!.title)
  let audio: HTMLAudioElement | undefined
  let fadeTimer: ReturnType<typeof setInterval> | undefined

  // Volume vers `target` en FADE_MS, puis `done`
  function fade(target: number, done?: () => void) {
    clearInterval(fadeTimer)
    const a = audio!
    const start = a.volume
    const t0 = performance.now()
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / FADE_MS)
      a.volume = start + (target - start) * k
      if (k === 1) {
        clearInterval(fadeTimer)
        done?.()
      }
    }, 30)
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

  async function play() {
    if (playing.value) return
    if (!audio) setup()
    playing.value = true
    try {
      await audio!.play()
      fade(VOLUME)
    }
    catch {
      playing.value = false // lecture refusee (pas de geste utilisateur, fichier introuvable)
    }
  }

  function stop() {
    if (!playing.value || !audio) return
    playing.value = false
    fade(0, () => {
      if (!playing.value) audio!.pause()
    })
  }

  // Morceau suivant : fondu court, changement de fichier, retour du volume
  function next() {
    trackIndex.value = (trackIndex.value + 1) % TRACKS.length
    if (!audio) return
    if (!playing.value) {
      load()
      return
    }
    fade(0, () => {
      load()
      audio!.play().then(() => fade(VOLUME)).catch(() => {})
    })
  }

  const toggle = () => (playing.value ? stop() : play())

  onBeforeUnmount(() => {
    clearInterval(fadeTimer)
    if (audio) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
    audio = undefined
  })

  return { playing: readonly(playing), title, trackCount: TRACKS.length, toggle, play, stop, next }
}
