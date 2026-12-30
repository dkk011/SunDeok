import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { photosIn, useStore } from '../store'
import { Dot, Erase, Sheet, Stars, safeLink, useName } from '../ui'
import { Slides } from '../photos'
import { FORMS } from '../schema'
import { regionName } from '../regions'
import { moment, pretty, today, WEEK, weekday } from '../dates'
import type { Item, Who } from '../types'

const day = (d: string) => `${pretty(d)} ${WEEK[weekday(d)]}요일`

/** 기록을 누르면 먼저 나오는 읽기 화면. 입력 항목 표(schema.ts)를 보고 채우며, 수정 버튼은 쓴 사람에게만 보인다. */
export function ViewSheet({ item: opened, onClose, onEdit }: { item: Item; onClose: () => void; onEdit: (item: Item) => void }) {
  const { list, me, save, toast } = useStore(); const nameOf = useName()
  const item = list(opened.kind).find(i => i.id === opened.id) as Item | undefined // 보는 동안 상대방이 고치거나 지울 수 있다
  if (!item || item.kind === 'settings' || item.kind === 'habitlog') return null
  const d = item.data as Record<string, unknown>, text = (k: string) => (typeof d[k] === 'string' ? d[k] as string : '')
  const rows: [string, ReactNode][] = [], tags: string[] = []
  for (const f of FORMS[item.kind].fields) {
    const v = d[f.key]
    if (!v || ['title', 'caption', 'date', 'end', 'time'].includes(f.key)) continue
    if (f.type === 'toggle') tags.push(f.label)
    else if (f.type === 'choice') tags.push(String(v))
    else if (f.type === 'region') rows.push([f.label, regionName(String(v))])
    else if (f.type === 'rating') rows.push([f.label, <Stars n={Number(v)} />])
    else if (f.type === 'money') rows.push([f.label, `${Number(v).toLocaleString('ko-KR')}원`])
    else if (f.type === 'who' || f.type === 'slot') rows.push([f.label, <><Dot who={v as Who} />{nameOf(v as Who)}</>])
    else if (f.type === 'url') { const url = safeLink(String(v)); if (url) rows.push([f.label, <a className="link" href={url} target="_blank" rel="noopener noreferrer">지도에서 보기 <ExternalLink /></a>]) }
    else if (f.type === 'text') rows.push([f.label, String(v)])
  }
  if (item.kind === 'bucket') tags.push(item.data.done ? `${item.data.doneDate ? `${pretty(item.data.doneDate)}에 ` : ''}완료` : '아직이에요')
  const when = text('date') && [day(text('date')), text('end') && `~ ${day(text('end'))}`, text('time')].filter(Boolean).join(' ')
  if (item.kind === 'stop' && item.data.done) tags.push('다녀왔어요')
  const pics = 'photo' in item.data ? photosIn(item.data) : []
  const body = text('body') || text('memo'), mine = item.author === me || item.kind === 'stop'
  // 새로 저장할 때도 폰과 서버의 시계 차이로 두 시각이 조금 다를 수 있어 1분 넘게 벌어졌을 때만 고친 것으로 본다.
  // 버킷리스트는 완료를 눌러도 시각이 바뀌므로 표시하지 않는다.
  const edited = item.kind !== 'bucket' && item.kind !== 'stop' && Date.parse(item.updatedAt) - Date.parse(item.createdAt) > 60000
  return <Sheet title={text('title') || text('caption') || FORMS[item.kind].name} onClose={onClose} /* 데이트 경로는 둘이 함께 짜므로 누구나 고칠 수 있다 */ action={mine && <button className="btn" onClick={() => onEdit(item)}>수정</button>}>
    <div className="view">
      {pics.length > 0 && <Slides paths={pics} alt={text('caption') || text('title') || '사진'} />}
      {(when || tags.length > 0) && <p className="when">{when}{tags.map(t => <span className="tag" key={t}>{t}</span>)}</p>}
      {rows.length > 0 && <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {body && <p className="memo">{body}</p>}
      {/* 버킷리스트 완료처럼 누구나 누를 수 있다 */}
      {item.kind === 'place' && item.data.wish && <button className="btn wide went" onClick={async () => { const { wish: _, ...rest } = item.data; if (await save('place', { ...rest, date: today() }, item.id)) { toast('다녀온 곳으로 옮겼어요.'); onClose() } }}>다녀왔어요</button>}
      <p className="hint memo-info"><Dot who={item.author} />{nameOf(item.author)}, {moment(item.createdAt)}에 남겼어요{edited && <><br />{moment(item.updatedAt)}에 고쳤어요</>}</p>
      {mine && <Erase item={item} onDone={onClose} />}
    </div>
  </Sheet>
}
