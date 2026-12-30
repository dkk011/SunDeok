import { useMemo, useState } from 'react'
import KoreaShapes from './korea'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import atlas from 'world-atlas/countries-110m.json'
import { Plus } from 'lucide-react'
import { Empty, Page, usePlaces, type Editing } from '../ui'
import { Photo } from '../photos'
import { pretty } from '../dates'
import { KOREA, SEOUL, numericToKey, regionName } from '../regions'

const topo = atlas as unknown as Topology<{ countries: GeometryCollection }>
const shapes = (() => {
  const all = feature(topo, topo.objects.countries)
  all.features = all.features.filter(f => f.id !== '010') // 남극은 빼서 지도를 크게
  const path = geoPath(geoNaturalEarth1().fitSize([360, 190], all))
  return all.features.map((f, i) => ({ id: i, key: f.id ? numericToKey(String(f.id)) : '', d: path(f) ?? '' }))
})()

export function WorldShapes({ on, sel, onPick }: { on: Set<string>; sel?: string; onPick?: (key: string) => void }) {
  return <svg className="world" viewBox="0 0 360 190" role="img" aria-label="함께 다녀온 나라 지도">{shapes.map(s => <path key={s.id} d={s.d} data-on={on.has(s.key) || undefined} data-home={s.key === 'world:KR' || undefined} data-sel={(!!sel && sel === s.key) || undefined} onClick={() => { if (s.key.length === 8 && s.key !== 'world:KR') onPick?.(s.key) }} />)}</svg>
}

export default function Maps({ world, wish: from = false, open }: { world?: boolean; wish?: boolean; open: (e: Editing) => void }) {
  const [wish, setWish] = useState(from)
  const [scope, setScope] = useState<'kr' | 'seoul'>('kr')
  const [sel, setSel] = useState<string>()
  const all = usePlaces(), places = wish ? all.wish : all.been; const cur = world ? 'world' : scope
  const count = useMemo(() => {
    const m = new Map<string, number>(); const up = (k: string) => m.set(k, (m.get(k) ?? 0) + 1)
    // 서울의 구에 남긴 기록은 전국 지도의 서울에도 센다.
    for (const p of places) { up(p.data.region); if (p.data.region.startsWith('seoul:')) up('kr:서울') }
    return m
  }, [places])
  const tiles = scope === 'kr' ? KOREA : SEOUL
  const match = (r: string) => sel ? r === sel || (sel === 'kr:서울' && r.startsWith('seoul:')) : world ? r.startsWith('world:') : scope === 'seoul' ? r.startsWith('seoul:') : !r.startsWith('world:')
  const shown = places.filter(p => match(p.data.region)).sort((a, b) => (b.data.date ?? b.createdAt).localeCompare(a.data.date ?? a.createdAt))
  const n = [...count.keys()].filter(k => k.startsWith(`${cur}:`)).length
  const add = () => open({ kind: 'place', preset: { ...(sel && { region: sel }), ...(wish && { wish: true }) } })
  const label = wish ? '가보고 싶은 곳' : '다녀온 곳', mine = places.filter(p => p.data.region.startsWith('world:') === !!world).length
  return <Page title={world ? '세계 지도' : '데이트 지도'} action={<button className="icon fill" aria-label={`${label} 추가`} onClick={add}><Plus /></button>}>
    <div data-wish={wish || undefined}>
    <div className="chips"><button aria-pressed={!wish} onClick={() => setWish(false)}>다녀온 곳</button><button aria-pressed={wish} onClick={() => setWish(true)}>가보고 싶은 곳</button></div>
    {!world && <div className="chips"><button aria-pressed={scope === 'kr'} onClick={() => { setScope('kr'); setSel(undefined) }}>전국</button><button aria-pressed={scope === 'seoul'} onClick={() => { setScope('seoul'); setSel(undefined) }}>서울</button></div>}
    <p className="lead">{wish ? (mine ? `가보고 싶은 곳 ${mine}곳을 모았어요` : '다음에 같이 갈 곳을 모아요') : world ? `${n}개국을 함께 다녀왔어요` : `${tiles.length}곳 중 ${n}곳을 함께 다녀왔어요`}</p>
    {world ? <WorldShapes on={new Set(count.keys())} sel={sel} onPick={k => setSel(sel === k ? undefined : k)} />
      : scope === 'kr' ? <><KoreaShapes on={new Set(count.keys())} sel={sel} onPick={k => setSel(sel === k ? undefined : k)} />
        <div className="regions" role="group" aria-label="지역">{KOREA.map(([name]) => { const k = `kr:${name}`, c = count.get(k) ?? 0; return <button key={k} data-on={c > 0 || undefined} aria-pressed={sel === k} aria-label={`${name}, 기록 ${c}개`} onClick={() => setSel(sel === k ? undefined : k)}>{name}{c > 0 && <small>{c}</small>}</button> })}</div></>
      : <div className="tilemap seoul">{tiles.map(([name, x, y]) => { const k = `${scope}:${name}`, c = count.get(k) ?? 0; const pic = places.find(p => p.data.region === k && p.data.photo)?.data.photo; return <button key={k} style={{ gridColumn: x + 1, gridRow: y + 1 }} data-on={c > 0 || undefined} data-pic={!!pic || undefined} aria-pressed={sel === k} aria-label={`${name}, 기록 ${c}개`} onClick={() => setSel(sel === k ? undefined : k)}>{pic && <Photo path={pic} />}<b>{name}</b>{c > 0 && <small>{c}</small>}</button> })}</div>}
    <h2 className="month">{sel ? regionName(sel) : '모든 기록'}</h2>
    {shown.map(i => <button className="row" key={i.id} onClick={() => open({ kind: 'place', item: i })}>{i.data.photo && <Photo path={i.data.photo} className="thumb" />}<span className="grow"><b>{i.data.title}</b><small>{[regionName(i.data.region), i.data.date && pretty(i.data.date), i.data.memo].filter(Boolean).join(', ')}</small></span></button>)}
    {!shown.length && <Empty onAdd={add} label={`${label} 추가`}>{sel ? `${regionName(sel)}에는 아직 기록이 없어요.` : wish ? '가고 싶은 곳을 남기면 지도에 보라색으로 표시돼요.' : '다녀온 곳을 남기면 지도가 채워져요.'}</Empty>}</div></Page>
}
