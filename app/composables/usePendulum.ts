/**
 * Enseigne suspendue : pendule amorti (angle en degres) plus un petit ressort vertical (rebond des chaines).
 * Des rafales de vent aleatoires la relancent, avec parfois de longs moments de calme ou elle s'immobilise.
 * `push(direction)` la pousse franchement (clic). La boucle s'arrete quand l'element n'est pas visible.
 * `strength` (1 par defaut) module rafales et poussee : 0.5 pour un objet plus lourd qui bouge moins.
 */
export function usePendulum(target: Ref<HTMLElement | undefined>, { strength = 1 } = {}) {
  const angle = ref(0) // degres
  const drop = ref(0) // px, rebond vertical

  // Pendule : periode ~2,4 s, amortissement leger (s'eteint en ~8 s)
  const STIFFNESS = (2 * Math.PI / 2.4) ** 2
  const DAMPING = 0.45
  // Ressort vertical des chaines : rapide, vite amorti
  const Y_STIFFNESS = 220
  const Y_DAMPING = 14
  const MAX_ANGLE = 14

  let velocity = 0
  let yVelocity = 0
  let nextGust = 0
  let last = 0
  let frame = 0
  let visible = true
  let observer: IntersectionObserver | undefined

  const rand = (min: number, max: number) => min + Math.random() * (max - min)

  function scheduleGust(now: number) {
    // Un tiers du temps : longue accalmie, sinon rafale proche
    nextGust = now + (Math.random() < 0.33 ? rand(8, 14) : rand(2.5, 7)) * 1000
  }

  function gust() {
    // Rafale douce ou franche, dans un sens au hasard
    const gustStrength = (Math.random() < 0.25 ? rand(10, 16) : rand(3, 8)) * strength
    velocity += gustStrength * (Math.random() < 0.5 ? -1 : 1)
  }

  function step(now: number) {
    frame = 0
    if (!visible || document.hidden) { last = 0; return }
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0
    last = now
    if (now >= nextGust) { gust(); scheduleGust(now) }

    velocity += (-STIFFNESS * angle.value - DAMPING * velocity) * dt
    angle.value = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle.value + velocity * dt))
    yVelocity += (-Y_STIFFNESS * drop.value - Y_DAMPING * yVelocity) * dt
    drop.value += yVelocity * dt

    frame = requestAnimationFrame(step)
  }

  function start() {
    if (!frame) frame = requestAnimationFrame(step)
  }

  /** Poussee au clic : direction -1 (vers la gauche) ou 1 (vers la droite). */
  function push(direction: number) {
    velocity += direction * rand(28, 38) * strength
    yVelocity += 90 // les chaines encaissent : petit plongeon (~3 px) puis rebond
    scheduleGust(performance.now()) // pas de rafale juste apres
    start()
  }

  onMounted(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    angle.value = rand(-2, 2)
    scheduleGust(performance.now() - 2000)
    observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting
      if (visible) start()
    })
    if (target.value) observer.observe(target.value)
    document.addEventListener('visibilitychange', start)
    start()
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    observer?.disconnect()
    document.removeEventListener('visibilitychange', start)
  })

  const style = computed(() => ({ transform: `translateY(${drop.value.toFixed(2)}px) rotate(${angle.value.toFixed(3)}deg)` }))
  return { style, push }
}
