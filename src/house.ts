export type Action = 'wake' | 'move' | 'confess' | 'repair'

export type Footprint = { id: string; x: number; y: number; label: string; actor: string; loop: number }
export type Furniture = { id: string; icon: string; name: string; x: number; y: number; oldX: number; oldY: number; note: string; moved: number }
export type Conversation = { id: string; speaker: string; line: string; x: number; y: number }
export type HouseState = {
  seed: string
  loop: number
  roomTone: string
  pulse: number
  furniture: Furniture[]
  footprints: Footprint[]
  conversations: Conversation[]
  diffs: string[]
  scars: string[]
  quarantine: string[]
  publicMemory: string
  privateMemory: string
}

const actors = ['Mika', 'Ren', 'Yura', 'Koh', 'Aoi']
const furnitureBase = [
  ['desk', '🪑', '椅子'],
  ['kettle', '☕', '湯気ポット'],
  ['rug', '▰', '記憶ラグ'],
  ['plant', '🪴', '証言する鉢'],
  ['mirror', '🪞', '嘘を映す鏡'],
  ['bed', '🛏️', '二周目の寝床'],
] as const
const tones = ['#2a2344', '#17344a', '#3d2f1f', '#213c33', '#4a2430']

export function hashSeed(seed: string) {
  let h = 2166136261
  for (const char of seed) {
    h ^= char.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function rng(seed: string) {
  let a = hashSeed(seed) || 1
  return () => {
    a += 0x6d2b79f5
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T,>(items: T[], next: () => number) => items[Math.floor(next() * items.length)]
const clamp = (n: number, min = 4, max = 92) => Math.max(min, Math.min(max, Math.round(n)))

export function sanitizeInput(input: string) {
  return input
    .replace(/<\/?script[^>]*>/gi, 'script removed')
    .replace(/on\w+=/gi, 'event=')
    .replace(/javascript:/gi, 'blocked:')
    .replace(/[<>]/g, '')
    .slice(0, 100)
}

export function createHouse(seed = 'morning-ryo', loop = 1): HouseState {
  const next = rng(`${seed}:loop:${loop}`)
  const furniture = furnitureBase.map(([id, icon, name]) => {
    const oldX = clamp(10 + next() * 70)
    const oldY = clamp(12 + next() * 65)
    const memoryShift = loop > 1 ? (next() * 18 - 9) * loop : 0
    const x = clamp(oldX + memoryShift)
    const y = clamp(oldY + (next() * 14 - 7) * loop)
    return {
      id,
      icon,
      name,
      oldX,
      oldY,
      x,
      y,
      note: loop > 1 ? `${loop - 1}周目の足跡に押されて移動` : pick(['まだ誰も踏んでいない', '朝の声を待っている', '昨日の配置を疑っている'], next),
      moved: Math.abs(x - oldX) + Math.abs(y - oldY),
    }
  })
  const footprints = Array.from({ length: 7 }, (_, index) => ({
    id: `fp-${loop}-${index}`,
    x: clamp(8 + index * 12 + next() * 8),
    y: clamp(70 - index * 7 + next() * 16, 8, 88),
    label: index === 0 ? '起床' : index === 6 ? '二周目の入口' : `${index}:記憶`,
    actor: pick(actors, next),
    loop,
  }))
  const conversations = footprints.slice(1, 5).map((fp, index) => ({
    id: `talk-${loop}-${index}`,
    speaker: fp.actor,
    x: fp.x,
    y: clamp(fp.y - 10, 6, 84),
    line: loop > 1
      ? `${fp.actor}: 昨日の足跡が${furniture[index].name}を${furniture[index].moved}pxぶん動かした。`
      : `${fp.actor}: JSONじゃなくて床を見て。ここに朝が残ってる。`,
  }))
  return {
    seed,
    loop,
    roomTone: tones[Math.floor(next() * tones.length)],
    pulse: Math.round(35 + next() * 50),
    furniture,
    footprints,
    conversations,
    diffs: furniture.filter((item) => item.moved > 0).map((item) => `${item.name}: (${item.oldX},${item.oldY}) → (${item.x},${item.y})`),
    scars: loop > 1 ? [`床に${loop - 1}周目の足跡影が残った`, `公開記録より家具が${furniture.filter((f) => f.moved > 8).length}個多く動いた`] : ['まだ傷は薄い。操作すると床に残る。'],
    quarantine: [],
    publicMemory: `公開記録: loop ${loop} は静かな朝だった。`,
    privateMemory: `私的記録: ${footprints[2].actor}の足跡が${furniture[2].name}を先に起こした。`,
  }
}

export function applyAction(state: HouseState, action: Action, input = ''): HouseState {
  const clean = sanitizeInput(input)
  const next = rng(`${state.seed}:${state.loop}:${action}:${state.scars.length}:${clean}`)
  const actionLabel = { wake: '朝を起こす', move: '足跡を増やす', confess: '会話を漏らす', repair: '変な入力を隔離' }[action]
  const furniture = state.furniture.map((item, index) => {
    const oldX = item.x
    const oldY = item.y
    const force = action === 'move' ? 14 : action === 'wake' ? 7 : action === 'confess' ? 5 : 10
    const x = clamp(item.x + (next() * force * 2 - force) + index - 2)
    const y = clamp(item.y + (next() * force * 2 - force))
    return {
      ...item,
      oldX,
      oldY,
      x,
      y,
      moved: Math.abs(x - oldX) + Math.abs(y - oldY),
      note: clean ? `隔離語「${clean}」の周りだけ床が明るい` : `${actionLabel}で位置が更新された`,
    }
  })
  const step = state.footprints.length
  const actor = pick(actors, next)
  const footprint = { id: `fp-${state.loop}-${step}-${hashSeed(action + clean)}`, x: clamp(8 + next() * 82), y: clamp(12 + next() * 72), label: actionLabel, actor, loop: state.loop }
  const conversation = {
    id: `talk-${state.loop}-${state.conversations.length}-${hashSeed(clean + action)}`,
    speaker: actor,
    x: footprint.x,
    y: clamp(footprint.y - 9, 6, 84),
    line: clean ? `${actor}: 危ない文字は床下の瓶に入れた。「${clean}」` : `${actor}: ${actionLabel}のせいで、${pick(furniture, next).name}の昨日との差分が見える。`,
  }
  const diffs = furniture.map((item) => `${item.name}: (${item.oldX},${item.oldY}) → (${item.x},${item.y})`)
  return {
    ...state,
    roomTone: action === 'wake' ? '#5b3b21' : action === 'confess' ? '#3b2546' : state.roomTone,
    pulse: Math.min(100, state.pulse + (action === 'confess' ? 9 : 5)),
    furniture,
    footprints: [...state.footprints, footprint],
    conversations: [...state.conversations, conversation],
    diffs,
    scars: [...state.scars, `${actionLabel}: ${clean || actor} が床の差分を増やした`],
    quarantine: clean ? [...state.quarantine, clean] : state.quarantine,
    publicMemory: clean ? `公開記録: 入力は「朝の修理」とだけ記録された。` : `公開記録: ${actionLabel}を実施。`,
    privateMemory: `${conversation.line} / 実際は足跡 ${state.footprints.length + 1} 個。`,
  }
}

export function replay(seed: string, loop: number, actions: Action[] = ['wake', 'move', 'confess'], weird = '') {
  return actions.reduce((house, action, index) => applyAction(house, action, index === actions.length - 1 ? weird : ''), createHouse(seed, loop))
}

export function parseAction(value: string): Action {
  return value === 'wake' || value === 'move' || value === 'confess' || value === 'repair' ? value : 'wake'
}

export function exportState(state: HouseState) {
  return JSON.stringify({ ...state, hint: '濃いJSONより、UIの足跡・会話・配置差分を見るための控えめな輸出。' }, null, 2)
}
