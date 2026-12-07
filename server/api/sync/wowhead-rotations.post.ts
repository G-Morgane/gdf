export default defineEventHandler(async (event) => {
  await requireOfficer(event)
  return runTask('sync:wowhead-rotations')
})
