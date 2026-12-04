/**
 * Musique de taverne generee par le navigateur (Web Audio), sans fichier : boucle lofi aux couleurs celtiques
 * et « auberge de Hurlevent », composition originale en re dorien a 78 bpm, croches swinguees.
 * Piano electrique doux, harpe en arpeges, flute irlandaise avec ornements, basse ronde, batterie boom-bap feutree.
 * Traitement lofi : saturation legere, filtre passe-bas, pleurage de cassette (wow), craquements de vinyle, reverbe.
 * Le contexte audio ne se cree qu'au premier clic (regle d'autoplay des navigateurs) ; tout s'arrete au demontage.
 */

type Note = [midi: number, sixteenths: number] // midi 0 = silence
interface Bar {
  bass: number
  chord: number[] // voicing du piano (et de la harpe)
  turn?: { bass: number, chord: number[] } // changement d'accord a mi-mesure
  melody: Note[] // 16 doubles croches au total
}

// 8 mesures : Dm9 | Cmaj7 | Bbmaj7 | Am7 | Dm9 | Fmaj7 | C | Asus4 > A
const BARS: Bar[] = [
  { bass: 38, chord: [53, 57, 60, 64], melody: [[74, 6], [76, 2], [77, 4], [76, 2], [74, 2]] },
  { bass: 36, chord: [52, 55, 59, 62], melody: [[72, 4], [67, 2], [72, 2], [76, 6], [74, 2]] },
  { bass: 34, chord: [50, 53, 57, 60], melody: [[77, 6], [76, 2], [74, 4], [72, 2], [74, 2]] },
  { bass: 33, chord: [55, 57, 60, 64], melody: [[69, 12], [0, 4]] },
  { bass: 38, chord: [53, 57, 60, 64], melody: [[74, 2], [77, 2], [81, 6], [79, 2], [77, 2], [76, 2]] },
  { bass: 41, chord: [53, 57, 60, 64], melody: [[77, 4], [72, 4], [69, 4], [72, 2], [74, 2]] },
  { bass: 36, chord: [55, 60, 64, 67], melody: [[76, 6], [79, 2], [76, 4], [74, 2], [72, 2]] },
  { bass: 33, chord: [57, 62, 64, 69], turn: { bass: 33, chord: [57, 61, 64, 69] }, melody: [[76, 4], [74, 4], [73, 8]] }
]

// Une boucle = les 8 mesures. Intro sans batterie, puis la rythmique, la flute, et la melodie reprise a la harpe.
interface Layer { drums: boolean, harp: boolean, lead: 'none' | 'flute' | 'harp' }
const INTRO: Layer = { drums: false, harp: true, lead: 'none' }
const LOOPS: Layer[] = [
  { drums: true, harp: true, lead: 'none' },
  { drums: true, harp: true, lead: 'flute' },
  { drums: true, harp: false, lead: 'harp' },
  { drums: true, harp: true, lead: 'flute' }
]

const BPM = 78
const SIXTEENTH = 60 / BPM / 4
const SWING = 0.3 // retard des doubles croches paires, en part de double croche
const LOOKAHEAD = 0.25 // s programmees a l'avance
const VOLUME = 0.4

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const rand = (min: number, max: number) => min + Math.random() * (max - min)

export function useTavernMusic() {
  const playing = ref(false)
  let ctx: AudioContext | undefined
  let master: GainNode | undefined
  let bus: GainNode | undefined // instruments : entree de la chaine lofi et de la reverbe
  let wow: GainNode | undefined // pleurage commun, branche sur le detune de chaque oscillateur
  let noise: AudioBuffer | undefined
  let crackleBuffer: AudioBuffer | undefined
  let crackle: AudioBufferSourceNode | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  let nextTime = 0
  let step = 0 // double croche courante depuis le debut
  let stopTimeout: ReturnType<typeof setTimeout> | undefined

  function setup() {
    const c = ctx = new AudioContext()
    master = c.createGain()
    master.gain.value = 0
    master.connect(c.destination)

    // Chaine lofi : saturation douce puis passe-bas (son de cassette un peu etouffe)
    bus = c.createGain()
    const shaper = c.createWaveShaper()
    const curve = new Float32Array(1024)
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1
      curve[i] = Math.tanh(1.6 * x) / Math.tanh(1.6)
    }
    shaper.curve = curve
    const tape = c.createBiquadFilter()
    tape.type = 'lowpass'
    tape.frequency.value = 3400
    tape.Q.value = 0.5
    bus.connect(shaper).connect(tape).connect(master)

    // Reverbe de salle (~2,2 s), plus large que pour une gigue
    const length = Math.floor(c.sampleRate * 2.2)
    const impulse = c.createBuffer(2, length, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch)
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2.5
    }
    const reverb = c.createConvolver()
    reverb.buffer = impulse
    const wet = c.createGain()
    wet.gain.value = 0.35
    tape.connect(reverb).connect(wet).connect(master)

    // Pleurage : LFO lent (+/- 7 cents) qui fait flotter la hauteur de tout le monde
    const lfo = c.createOscillator()
    lfo.frequency.value = 0.55
    wow = c.createGain()
    wow.gain.value = 7
    lfo.connect(wow)
    lfo.start()

    noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const n = noise.getChannelData(0)
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1

    // Vinyle : souffle grave tres bas et petits clics epars, boucle de 6 s
    crackleBuffer = c.createBuffer(1, c.sampleRate * 6, c.sampleRate)
    const v = crackleBuffer.getChannelData(0)
    let hiss = 0
    for (let i = 0; i < v.length; i++) {
      hiss = hiss * 0.96 + (Math.random() * 2 - 1) * 0.04
      v[i] = hiss * 0.25
      if (Math.random() < 0.00012) v[i] += (Math.random() < 0.5 ? -1 : 1) * rand(0.3, 0.9)
    }
  }

  function startCrackle() {
    const c = ctx!
    crackle = c.createBufferSource()
    crackle.buffer = crackleBuffer!
    crackle.loop = true
    const hp = c.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 800
    const g = c.createGain()
    g.gain.value = 0.09
    crackle.connect(hp).connect(g).connect(master!)
    crackle.start()
  }

  function tonal(type: OscillatorType, midi: number) {
    const osc = ctx!.createOscillator()
    osc.type = type
    osc.frequency.value = freq(midi)
    osc.detune.value = rand(-4, 4)
    wow!.connect(osc.detune)
    return osc
  }

  // Piano electrique feutre : fondamentale + petite cloche (2e harmonique) qui s'eteint vite
  function keys(notes: number[], t: number, dur: number, gain: number) {
    const c = ctx!
    for (const [i, midi] of notes.entries()) {
      const at = t + i * 0.008
      const body = tonal('sine', midi)
      const tine = tonal('sine', midi + 12)
      const env = c.createGain()
      env.gain.setValueAtTime(0.0001, at)
      env.gain.exponentialRampToValueAtTime(gain, at + 0.015)
      env.gain.exponentialRampToValueAtTime(gain * 0.4, at + dur * 0.6)
      env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.4)
      const tineEnv = c.createGain()
      tineEnv.gain.setValueAtTime(gain * 0.35, at)
      tineEnv.gain.exponentialRampToValueAtTime(0.0001, at + 0.35)
      body.connect(env).connect(bus!)
      tine.connect(tineEnv).connect(bus!)
      for (const o of [body, tine]) { o.start(at); o.stop(at + dur + 0.5) }
    }
  }

  // Harpe : triangle pince, filtre qui se referme
  function harp(midi: number, t: number, dur: number, gain: number) {
    const c = ctx!
    const osc = tonal('triangle', midi)
    const filter = c.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(4000, t)
    filter.frequency.exponentialRampToValueAtTime(700, t + dur + 0.4)
    const env = c.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(gain, t + 0.004)
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.9)
    osc.connect(filter).connect(env).connect(bus!)
    osc.start(t)
    osc.stop(t + dur + 1)
  }

  // Flute irlandaise : triangle + souffle, vibrato qui arrive sur les notes tenues
  function flute(midi: number, t: number, dur: number, gain: number) {
    const c = ctx!
    const osc = tonal('triangle', midi)
    const vibrato = c.createOscillator()
    vibrato.frequency.value = 5
    const depth = c.createGain()
    depth.gain.setValueAtTime(0, t)
    depth.gain.linearRampToValueAtTime(freq(midi) * 0.007, t + Math.min(dur, 0.4))
    vibrato.connect(depth).connect(osc.frequency)
    const env = c.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(gain, t + 0.04)
    env.gain.setValueAtTime(gain * 0.85, t + dur * 0.85)
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12)
    osc.connect(env).connect(bus!)
    const breath = c.createBufferSource()
    breath.buffer = noise!
    const band = c.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = freq(midi) * 2
    band.Q.value = 5
    const breathEnv = c.createGain()
    breathEnv.gain.setValueAtTime(gain * 0.3, t)
    breathEnv.gain.exponentialRampToValueAtTime(gain * 0.05, t + 0.1)
    breathEnv.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    breath.connect(band).connect(breathEnv).connect(bus!)
    for (const node of [osc, vibrato]) { node.start(t); node.stop(t + dur + 0.15) }
    breath.start(t, Math.random() * 0.3, dur + 0.05)
  }

  // Ornement « cut » de la musique irlandaise : note de passage tres breve au-dessus, juste avant la note
  function fluteWithCut(midi: number, t: number, dur: number, gain: number) {
    if (dur > SIXTEENTH * 3 && Math.random() < 0.45) {
      flute(midi + 2, t - 0.045, 0.04, gain * 0.7)
    }
    flute(midi, t, dur, gain)
  }

  function bass(midi: number, t: number, dur: number) {
    const c = ctx!
    const osc = tonal('sine', midi)
    const env = c.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(0.38, t + 0.02)
    env.gain.exponentialRampToValueAtTime(0.15, t + dur * 0.7)
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(env).connect(bus!)
    osc.start(t)
    osc.stop(t + dur + 0.05)
  }

  function noiseHit(t: number, type: BiquadFilterType, f: number, q: number, gain: number, decay: number) {
    const c = ctx!
    const src = c.createBufferSource()
    src.buffer = noise!
    const filter = c.createBiquadFilter()
    filter.type = type
    filter.frequency.value = f
    filter.Q.value = q
    const env = c.createGain()
    env.gain.setValueAtTime(gain, t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    src.connect(filter).connect(env).connect(bus!)
    src.start(t, Math.random() * 0.5, decay + 0.02)
  }

  function kick(t: number, gain: number) {
    const c = ctx!
    const osc = c.createOscillator()
    osc.frequency.setValueAtTime(115, t)
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.16)
    const env = c.createGain()
    env.gain.setValueAtTime(gain, t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.38)
    osc.connect(env).connect(bus!)
    osc.start(t)
    osc.stop(t + 0.4)
  }

  function snare(t: number, gain: number) {
    const c = ctx!
    const osc = c.createOscillator()
    osc.frequency.setValueAtTime(190, t)
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.08)
    const env = c.createGain()
    env.gain.setValueAtTime(gain * 0.5, t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
    osc.connect(env).connect(bus!)
    osc.start(t)
    osc.stop(t + 0.14)
    noiseHit(t, 'bandpass', 1700, 0.8, gain, 0.2) // caisse claire feutree (balai)
  }

  // Programme la double croche `step` a l'instant t
  function scheduleStep(t: number) {
    const barIndex = Math.floor(step / 16)
    const loopIndex = Math.floor(barIndex / BARS.length)
    const layer = loopIndex === 0 ? INTRO : LOOPS[(loopIndex - 1) % LOOPS.length]!
    const bar = BARS[barIndex % BARS.length]!
    const s = step % 16
    const half = s >= 8 && bar.turn ? bar.turn : bar
    const at = t + rand(-0.006, 0.006) // jeu un peu humain

    // Piano : accord pose sur le 1, rappel sur le « et » du 2 ; basse sur 1 et 3 (ou au changement d'accord)
    if (s === 0 || (s === 8 && bar.turn)) keys(half.chord, at, SIXTEENTH * 7, 0.055)
    if (s === 6) keys(half.chord.slice(1), at, SIXTEENTH * 5, 0.035)
    if (s === 0) bass(half.bass, t, SIXTEENTH * (bar.turn ? 7.5 : 9.5))
    if (s === 10 && !bar.turn) bass(half.bass + 7, t, SIXTEENTH * 5.5)
    if (s === 8 && bar.turn) bass(half.bass, t, SIXTEENTH * 7.5)

    // Harpe : arpege montant puis descendant en croches, une octave au-dessus du piano
    if (layer.harp && s % 2 === 0) {
      const order = [0, 1, 2, 3, 2, 1, 2, 3]
      const midi = half.chord[order[s / 2]!]! + 12
      harp(midi, at, SIXTEENTH * 2, s === 0 ? 0.07 : 0.045)
    }

    // Melodie : flute (avec ornements) ou harpe
    let pos = 0
    for (const [midi, len] of bar.melody) {
      if (pos === s && midi) {
        const accent = s % 4 === 0 ? 1 : 0.8
        if (layer.lead === 'flute') fluteWithCut(midi, at, len * SIXTEENTH * 0.95, 0.11 * accent)
        else if (layer.lead === 'harp') harp(midi, at, len * SIXTEENTH, 0.1 * accent)
      }
      pos += len
    }

    // Batterie boom-bap : grosse caisse 1 et « et » du 3 (+ un coup fantome une mesure sur deux),
    // caisse claire sur 2 et 4, charleston en croches avec dynamique irreguliere
    if (layer.drums) {
      if (s === 0 || s === 10) kick(t, 0.6)
      if (s === 7 && barIndex % 2 === 1) kick(t, 0.35)
      if (s === 4 || s === 12) snare(t, 0.32)
      if (s % 2 === 0) noiseHit(t, 'highpass', 7500, 0.7, s % 4 === 2 ? rand(0.05, 0.08) : rand(0.025, 0.045), s === 14 ? 0.12 : 0.035)
    }
  }

  function tick() {
    if (!ctx) return
    while (nextTime < ctx.currentTime + LOOKAHEAD) {
      const swing = step % 2 === 1 ? SWING * SIXTEENTH : 0
      scheduleStep(nextTime + swing)
      nextTime += SIXTEENTH
      step++
    }
  }

  async function play() {
    if (playing.value) return
    if (!ctx) setup()
    clearTimeout(stopTimeout)
    await ctx!.resume()
    const now = ctx!.currentTime
    master!.gain.cancelScheduledValues(now)
    master!.gain.setValueAtTime(master!.gain.value, now)
    master!.gain.linearRampToValueAtTime(VOLUME, now + 1.2)
    if (!crackle) startCrackle()
    step = 0
    nextTime = now + 0.1
    clearInterval(timer)
    timer = setInterval(tick, 50)
    tick()
    playing.value = true
  }

  function stop() {
    if (!playing.value || !ctx) return
    playing.value = false
    const now = ctx.currentTime
    master!.gain.cancelScheduledValues(now)
    master!.gain.setValueAtTime(master!.gain.value, now)
    master!.gain.linearRampToValueAtTime(0, now + 0.8)
    // Fondu termine : on arrete de programmer, le vinyle s'arrete et le contexte se met en pause
    stopTimeout = setTimeout(() => {
      clearInterval(timer)
      timer = undefined
      if (playing.value) return
      crackle?.stop()
      crackle = undefined
      ctx?.suspend()
    }, 900)
  }

  const toggle = () => (playing.value ? stop() : play())

  onBeforeUnmount(() => {
    clearInterval(timer)
    clearTimeout(stopTimeout)
    ctx?.close()
    ctx = undefined
  })

  return { playing: readonly(playing), toggle, play, stop }
}
