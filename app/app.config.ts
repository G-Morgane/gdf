export default defineAppConfig({
  ui: {
    colors: { primary: 'gold', neutral: 'stone' },
    card: {
      slots: {
        root: 'wow-panel',
        header: 'wow-panel-header'
      }
    },
    button: {
      compoundVariants: [{ color: 'primary', variant: 'solid', class: 'wow-btn' }]
    }
  }
})
