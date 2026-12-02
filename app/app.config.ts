export default defineAppConfig({
  ui: {
    // neutral : palette Tailwind « neutral », rechauffee dans main.css (bruns et cremes de la taverne)
    colors: { primary: 'gold', neutral: 'neutral' },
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
