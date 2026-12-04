<script setup lang="ts">
/**
 * Panneau de la machine a musique (HomeHero) : s'ouvre au clic sur la machine, au-dessus d'elle.
 * Meme plaque de cuir cloutee et meme encre ecrite a la main que l'affiche du raid (RaidNotice),
 * tailles en cqw pour suivre l'echelle de la scene comme elle.
 * Lecture/pause, morceau suivant, liste des morceaux et volume. Se ferme par Echap, la croix ou un clic a cote.
 */
type Music = ReturnType<typeof useTavernMusic>
const props = defineProps<{ music: Music }>()
const emit = defineEmits<{ close: [] }>()

const root = ref<HTMLElement>()
const playButton = ref<HTMLButtonElement>()

// Clic hors du panneau (la machine elle-meme ouvre et ferme le panneau : on la laisse faire)
function onPointerDown(e: PointerEvent) {
  const target = e.target as Element
  if (root.value?.contains(target) || target.closest('.is-music-box')) return
  emit('close')
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKey)
  playButton.value?.focus({ preventScroll: true })
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKey)
})

const volumeLabel = computed(() => `${Math.round(props.music.volume.value * 100)} %`)
</script>

<template>
  <div ref="root" class="panel-wrap" role="dialog" aria-label="Machine à musique">
    <div class="panel">
      <!-- Teinte de l'affiche du raid (RaidNotice, #notice-tint) : chaque canal ramene vers son brun rouge -->
      <svg width="0" height="0" class="absolute" aria-hidden="true">
        <filter id="music-panel-tint" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" values="0.70 0 0 0 0  0 0.50 0 0 0  0 0 0.42 0 0  0 0 0 1 0" />
        </filter>
      </svg>
      <span class="panel-under" aria-hidden="true" />
      <span class="panel-img" aria-hidden="true" />
      <div class="panel-body">
        <button type="button" class="close" aria-label="Fermer" @click="emit('close')">✕</button>
        <p class="kicker">Machine à musique</p>
        <p class="now">{{ music.title.value }}</p>

        <div class="transport">
          <button ref="playButton" type="button" class="ink-button" @click="music.toggle()">
            {{ music.playing.value ? '❚❚ Pause' : '▶ Jouer' }}
          </button>
          <button type="button" class="ink-button" @click="music.next()">Suivant ▸▸</button>
        </div>

        <ol class="tracks">
          <li v-for="(t, i) in music.tracks" :key="t">
            <button
              type="button" class="track" :class="{ 'is-current': i === music.trackIndex.value }"
              :aria-current="i === music.trackIndex.value" @click="music.select(i)"
            >
              <span class="track-mark" aria-hidden="true">{{ i === music.trackIndex.value && music.playing.value ? '♪' : '·' }}</span>{{ t }}
            </button>
          </li>
        </ol>

        <label class="volume" :title="`Volume : ${volumeLabel}`">
          <span class="volume-label">Volume</span>
          <input
            type="range" min="0" max="1" step="0.05" :value="music.volume.value" aria-label="Volume de la musique"
            @input="music.setVolume(Number(($event.target as HTMLInputElement).value))"
          >
          <span class="volume-value">{{ volumeLabel }}</span>
        </label>
      </div>
    </div>
  </div>
</template>

<style scoped>
.panel-wrap {
  container-type: inline-size;
  pointer-events: auto;
  filter: drop-shadow(0 4px 8px rgb(0 0 0 / 0.55));
  animation: drop-in 0.22s ease-out;
}
.panel {
  position: relative;
  aspect-ratio: 800 / 1000;
  color: #1c0a02;
  font-family: 'Almendra', 'Alegreya', Georgia, serif;
}
/* Plaque de cuir de l'affiche du raid (RaidNotice), meme teinte en un peu plus clair (panneau au premier plan) */
.panel-under, .panel-img {
  filter: sepia(0.85) saturate(1.5) brightness(0.8) hue-rotate(-6deg) url(#music-panel-tint);
}
.panel-under {
  position: absolute;
  inset: 2.5cqw;
  border-radius: 2cqw;
  background: url('/accueil/taverne/plaque.webp') 50% 50% / 130% 130% no-repeat;
  pointer-events: none;
}
.panel-img {
  position: absolute;
  inset: 0;
  border-style: solid;
  border-width: 12.5cqw;
  border-image: url('/accueil/taverne/plaque.webp') 100 fill / 12.5cqw stretch;
  pointer-events: none;
}
/* Zone utile : marge reduite, le texte centre passe entre les clous des coins */
.panel-body {
  position: absolute;
  left: 8.5%;
  right: 8.5%;
  top: 7%;
  bottom: 6.5%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3.2cqw;
  line-height: 1.15;
  text-align: center;
  text-shadow: 0 0 0.25cqw rgb(28 10 2 / 0.3);
  /* Comme sur l'affiche : l'encre se multiplie avec le cuir (grain et ombres passent a travers) */
  mix-blend-mode: multiply;
}
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
button:focus-visible, input:focus-visible { outline: 0.4cqw dashed #3a1a08; outline-offset: 0.6cqw; }
.close {
  position: absolute;
  top: 0;
  right: 0;
  font-size: 6cqw;
  line-height: 1;
  opacity: 0.7;
}
.close:hover { opacity: 1; }
.kicker {
  font-size: 5.4cqw;
  font-weight: 700;
  font-variant: small-caps;
  letter-spacing: 0.06em;
  color: #2a1206;
  opacity: 0.85;
}
.now {
  min-height: 2.3em;
  font-size: 7.2cqw;
  font-weight: 700;
  line-height: 1.1;
  text-wrap: balance;
  display: flex;
  align-items: center;
}
.transport { display: flex; gap: 9cqw; }
.ink-button {
  font-size: 6cqw;
  white-space: nowrap;
  font-weight: 700;
  padding: 0.6cqw 2.4cqw;
  border-bottom: 0.4cqw solid rgb(42 18 6 / 0.5);
}
.ink-button:hover { border-bottom-color: #2a1206; }
.tracks {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 2cqw;
  width: 100%;
  padding-top: 3.2cqw;
  border-top: 0.3cqw solid rgb(42 18 6 / 0.35);
}
.track {
  display: flex;
  gap: 1.6cqw;
  width: 100%;
  font-size: 4.9cqw;
  line-height: 1.15;
  text-align: left;
  opacity: 0.8;
}
.track:hover { opacity: 1; text-decoration: underline; }
.track.is-current { font-weight: 700; opacity: 1; }
.track-mark { width: 3cqw; flex: none; text-align: center; }
.volume {
  display: flex;
  align-items: center;
  gap: 2cqw;
  width: 100%;
  margin-top: auto;
  font-size: 4.9cqw;
  cursor: pointer;
}
.volume-value { width: 12cqw; flex: none; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
/* Curseur : rainure a l'encre, bouton en laiton */
.volume input {
  flex: 1;
  min-width: 0;
  height: 4cqw;
  margin: 0;
  background: transparent;
  cursor: pointer;
  appearance: none;
}
.volume input::-webkit-slider-runnable-track { height: 0.8cqw; border-radius: 0.4cqw; background: rgb(42 18 6 / 0.7); }
.volume input::-moz-range-track { height: 0.8cqw; border-radius: 0.4cqw; background: rgb(42 18 6 / 0.7); }
.volume input::-webkit-slider-thumb {
  appearance: none;
  width: 3.6cqw;
  height: 3.6cqw;
  margin-top: -1.4cqw;
  border: 0.3cqw solid #3a1a08;
  border-radius: 9999px;
  background: radial-gradient(circle at 35% 35%, #e8c27c, #9a6428);
}
.volume input::-moz-range-thumb {
  width: 3.6cqw;
  height: 3.6cqw;
  border: 0.3cqw solid #3a1a08;
  border-radius: 9999px;
  background: radial-gradient(circle at 35% 35%, #e8c27c, #9a6428);
}
@keyframes drop-in {
  from { opacity: 0; transform: translateY(1.5cqw); }
}
@media (prefers-reduced-motion: reduce) {
  .panel-wrap { animation: none; }
}
</style>
