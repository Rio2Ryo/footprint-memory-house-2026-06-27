import { useEffect, useMemo, useRef, useState } from 'react'
import { applyAction, createHouse, exportState, parseAction, replay, type Action, type HouseState } from './house'

declare global {
  interface Window {
    __APP_DEBUG__?: {
      getState: () => HouseState
      act: (name: string, input?: string) => HouseState
      replay: (loop?: number) => HouseState
      reset: (seed?: string) => HouseState
      export: () => string
    }
  }
}

const actions: Array<{ id: Action; label: string; help: string }> = [
  { id: 'wake', label: '朝を起こす', help: '部屋の色と家具の影が動く' },
  { id: 'move', label: '足跡を増やす', help: '床に新しい通り道が増える' },
  { id: 'confess', label: '会話を漏らす', help: '吹き出しが差分を喋る' },
  { id: 'repair', label: '変な入力を瓶に隔離', help: '危険文字を無害化して床下へ残す' },
]

function readParams() {
  const params = new URLSearchParams(location.search)
  return {
    seed: params.get('seed') || 'morning-ryo',
    loop: Math.max(1, Math.min(9, Number(params.get('loop') || 1))),
  }
}

export default function App() {
  const initial = useMemo(readParams, [])
  const [seed, setSeed] = useState(initial.seed)
  const [weird, setWeird] = useState('')
  const [house, setHouse] = useState(() => createHouse(initial.seed, initial.loop))
  const latest = useRef(house)
  latest.current = house

  const sync = (next: HouseState) => {
    latest.current = next
    setHouse(next)
    const url = new URL(location.href)
    url.searchParams.set('seed', next.seed)
    url.searchParams.set('loop', String(next.loop))
    history.replaceState(null, '', url)
    return next
  }

  const act = (action: Action, input = action === 'repair' ? weird : '') => sync(applyAction(latest.current, action, input))
  const reset = (nextSeed = seed) => {
    setSeed(nextSeed.slice(0, 48))
    return sync(createHouse(nextSeed.slice(0, 48), 1))
  }
  const replayLoop = (loop = latest.current.loop + 1) => sync(replay(latest.current.seed, Math.max(1, Math.min(9, loop)), ['wake', 'move', 'confess'], weird))

  useEffect(() => {
    window.__APP_DEBUG__ = {
      getState: () => latest.current,
      act: (name: string, input = '') => sync(applyAction(latest.current, parseAction(name), input)),
      replay: replayLoop,
      reset,
      export: () => exportState(latest.current),
    }
    return () => {
      delete window.__APP_DEBUG__
    }
  })

  const shareUrl = `${location.origin}${location.pathname}?seed=${encodeURIComponent(house.seed)}&loop=${house.loop}`

  return (
    <main>
      <section className="hero">
        <div>
          <p className="eyebrow">Footprint Memory House / seed: {house.seed}</p>
          <h1>JSONではなく、床の足跡が二周目の記憶を喋る。</h1>
          <p className="lead">操作するたびに足跡・家具のゴースト位置・吹き出し・公開記録と私的記録のズレが増える、朝の記憶箱庭。</p>
        </div>
        <div className="seedBox">
          <label>seed<input value={seed} onChange={(event) => setSeed(event.target.value.slice(0, 48))} /></label>
          <button onClick={() => reset(seed)}>このseedで生成</button>
          <button onClick={() => replayLoop(house.loop + 1)}>2周目へ送る</button>
        </div>
      </section>

      <section className="controls" aria-label="操作">
        {actions.map((action) => (
          <button key={action.id} onClick={() => act(action.id)}>
            <strong>{action.label}</strong><span>{action.help}</span>
          </button>
        ))}
      </section>

      <section className="weirdPanel">
        <label>変な入力を床下の瓶に残す<input value={weird} onChange={(event) => setWeird(event.target.value)} placeholder="<svg onload=alert(1)>朝の幽霊" /></label>
        <button onClick={() => act('repair', weird)}>無害化して隔離</button>
      </section>

      <section className="stageWrap">
        <div className="metrics"><span>loop {house.loop}</span><span>足跡 {house.footprints.length}</span><span>会話 {house.conversations.length}</span><span>脈拍 {house.pulse}</span><span>隔離瓶 {house.quarantine.length}</span></div>
        <div className="room" style={{ background: `radial-gradient(circle at ${house.pulse}% 15%, rgba(255,233,172,.38), transparent 28%), linear-gradient(135deg, ${house.roomTone}, #0d1323)` }}>
          <div className="floorGrid" />
          {house.furniture.map((item) => (
            <article className="furniture" key={item.id} style={{ left: `${item.x}%`, top: `${item.y}%` }} aria-label={item.name}>
              <span className="ghost" style={{ transform: `translate(${item.oldX - item.x}%, ${item.oldY - item.y}%)` }}>{item.icon}</span>
              <b>{item.icon}</b><small>{item.name}</small><em>{item.note}</em>
            </article>
          ))}
          {house.footprints.map((fp, index) => <span className="footprint" key={fp.id} style={{ left: `${fp.x}%`, top: `${fp.y}%`, animationDelay: `${index * 80}ms` }}>👣<small>{fp.actor}<br />{fp.label}</small></span>)}
          {house.conversations.map((talk) => <p className="bubble" key={talk.id} style={{ left: `${talk.x}%`, top: `${talk.y}%` }}><strong>{talk.speaker}</strong>{talk.line}</p>)}
        </div>
      </section>

      <section className="panels">
        <article><h2>公開記録 / 私的記録</h2><p>{house.publicMemory}</p><p className="private">{house.privateMemory}</p></article>
        <article><h2>配置差分</h2><ul>{house.diffs.slice(0, 6).map((diff) => <li key={diff}>{diff}</li>)}</ul></article>
        <article><h2>傷跡と隔離瓶</h2><ul>{[...house.scars, ...house.quarantine.map((q) => `瓶: ${q}`)].slice(-7).map((scar, index) => <li key={`${index}-${scar}`}>{scar}</li>)}</ul></article>
      </section>

      <footer><code>{shareUrl}</code><button onClick={() => navigator.clipboard?.writeText(shareUrl).catch(() => undefined)}>share URLをコピー</button></footer>
    </main>
  )
}
