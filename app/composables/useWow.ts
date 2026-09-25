export const CLASS_LABELS: Record<string, string> = {
  WARRIOR: 'Guerrier', PALADIN: 'Paladin', HUNTER: 'Chasseur', ROGUE: 'Voleur', PRIEST: 'Prêtre',
  SHAMAN: 'Chaman', MAGE: 'Mage', WARLOCK: 'Démoniste', DRUID: 'Druide'
}

export const CLASS_COLORS: Record<string, string> = {
  WARRIOR: '#C69B6D', PALADIN: '#F48CBA', HUNTER: '#AAD372', ROGUE: '#FFF468', PRIEST: '#FFFFFF',
  SHAMAN: '#0070DD', MAGE: '#3FC7EB', WARLOCK: '#8788EE', DRUID: '#FF7C0A'
}

export function useWow() {
  const classLabel = (c?: string | null) => (c ? CLASS_LABELS[c] ?? c : '?')
  const classColor = (c?: string | null) => (c ? CLASS_COLORS[c] ?? '#999' : '#999')
  const formatDate = (d?: string | Date | null) => d ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d)) : ''
  return { classLabel, classColor, formatDate }
}
