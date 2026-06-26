import { describe, expect, it } from 'vitest'
import { applyAction, createHouse, replay, sanitizeInput } from './house'

describe('footprint memory engine', () => {
  it('is deterministic for same seed and loop', () => {
    expect(createHouse('morning-ryo', 2)).toEqual(createHouse('morning-ryo', 2))
  })

  it('changes visible room state across seeds', () => {
    expect(createHouse('morning-ryo', 1).furniture.map((f) => f.x)).not.toEqual(createHouse('other-seed', 1).furniture.map((f) => f.x))
  })

  it('adds footprints, conversations and furniture diffs when operated', () => {
    const before = createHouse('morning-ryo', 1)
    const after = applyAction(before, 'move')
    expect(after.footprints.length).toBe(before.footprints.length + 1)
    expect(after.conversations.length).toBe(before.conversations.length + 1)
    expect(after.diffs.length).toBeGreaterThan(0)
  })

  it('sanitizes hostile weird input', () => {
    const clean = sanitizeInput('<svg onload=alert(1)>javascript:朝<script>x</script>')
    expect(clean).not.toContain('<')
    expect(clean).not.toContain('onload=')
    expect(clean).not.toContain('javascript:')
  })

  it('keeps duplicate action ids unique', () => {
    const house = replay('morning-ryo', 2, ['move', 'move', 'move'])
    const ids = [...house.footprints.map((f) => f.id), ...house.conversations.map((c) => c.id)]
    expect(new Set(ids).size).toBe(ids.length)
  })
})
