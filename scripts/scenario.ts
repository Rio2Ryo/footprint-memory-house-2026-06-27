import { replay, parseAction, type Action } from '../src/house'

const args = process.argv.slice(2)
const valueOf = (name: string, fallback = '') => {
  const prefixed = args.find((arg) => arg.startsWith(`--${name}=`))
  if (prefixed) return prefixed.slice(name.length + 3)
  const index = args.indexOf(`--${name}`)
  return index >= 0 ? args[index + 1] || fallback : fallback
}
const seed = valueOf('seed', 'morning-ryo')
const loop = Math.max(1, Math.min(9, Number(valueOf('loop', '1'))))
const weird = valueOf('weird', '')
const actions = valueOf('actions', 'wake,move,confess').split(',').map(parseAction) as Action[]
const json = args.includes('--json')
const house = replay(seed, loop, actions, weird)

if (json) {
  console.log(JSON.stringify(house, null, 2))
} else {
  console.log(`Footprint Memory House seed=${seed} loop=${loop}`)
  console.log(`footprints=${house.footprints.length} conversations=${house.conversations.length} quarantine=${house.quarantine.length}`)
  console.log(`public=${house.publicMemory}`)
  console.log(`private=${house.privateMemory}`)
  console.log('diffs:')
  for (const diff of house.diffs) console.log(`- ${diff}`)
}
