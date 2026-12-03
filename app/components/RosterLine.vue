<script setup lang="ts">
/** Une ligne du registre de la guilde : portrait, nom, classe et spe, niveau d'objet, BiS obtenus. */
defineProps<{
  character: { id: number, name: string, className: string | null, specName: string | null, isMain: boolean, race?: string | null, avatar?: string | null,
    averageItemLevel: number | null, bisObtained?: number | null, bisTotal?: number | null }
}>()
const { classLabel, classColor } = useWow()
</script>

<template>
  <NuxtLink :to="`/roster/${character.name}`" class="line">
    <CharacterAvatar :character="character" :size="30" class="line-avatar" loading="eager" />
    <span class="line-who">
      <span class="line-name">{{ character.name }}</span>
      <span class="line-class">
        <span class="line-dot" :style="{ background: classColor(character.className) }" />
        {{ [character.specName, classLabel(character.className)].filter(Boolean).join(' ') }}<template v-if="!character.isMain">, reroll</template>
      </span>
    </span>
    <span class="line-stat" title="Niveau d'objet moyen">{{ character.averageItemLevel ? Math.round(character.averageItemLevel) : '' }}</span>
    <span class="line-stat line-bis" title="BiS obtenus">{{ character.bisTotal ? `${character.bisObtained} / ${character.bisTotal}` : '' }}</span>
  </NuxtLink>
</template>

<style scoped>
.line {
  display: flex;
  align-items: center;
  gap: 0.9cqw;
  padding: 0.42cqw 0.5cqw;
  border-bottom: 1px solid rgb(90 55 25 / 0.25);
  border-radius: 0.3cqw;
  transition: background 0.15s;
}
.line:hover { background: rgb(120 70 30 / 0.1); }
.line-avatar { width: max(2.6cqw, 24px) !important; height: max(2.6cqw, 24px) !important; }
.line-who { display: flex; flex-direction: column; min-width: 0; flex: 1; line-height: 1.15; }
.line-name { font-size: max(1.45cqw, 13px); font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.line-class { display: flex; align-items: center; gap: 0.35cqw; font-size: max(1.05cqw, 10px); font-style: italic; color: #6a4a2a; white-space: nowrap; overflow: hidden; }
.line-dot { flex-shrink: 0; width: 0.7cqw; height: 0.7cqw; min-width: 7px; min-height: 7px; border-radius: 9999px; box-shadow: 0 0 0 1px rgb(60 30 10 / 0.45); }
.line-stat { width: 3.4cqw; text-align: right; font-size: max(1.3cqw, 12px); font-weight: 800; font-variant-numeric: tabular-nums; }
.line-bis { width: 5cqw; font-weight: 600; color: #6a4a2a; }
</style>
