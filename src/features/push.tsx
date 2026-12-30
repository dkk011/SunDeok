import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { Page } from '../ui'
import { pushOff, pushOn, pushState, pushTest, type PushState } from '../push'

const TEXT: Record<PushState, string> = {
  trial: '체험 모드에서는 알림을 쓸 수 없어요.',
  setup: '알림 서버 설정이 아직 끝나지 않았어요. README의 푸시 알림 항목을 따라 해 주세요.',
  install: '아이폰은 홈 화면에 추가한 SunDeok에서만 알림을 켤 수 있어요. Safari의 공유 버튼에서 홈 화면에 추가한 다음, 그 아이콘으로 열어 주세요.',
  unsupported: '이 브라우저는 알림을 지원하지 않아요.',
  denied: '알림이 막혀 있어요. 폰 설정의 알림에서 SunDeok을 허용한 다음 다시 열어 주세요.',
  off: '상대방이 새 기록을 남기면 이 폰으로 알려드려요.',
  on: '이 폰에서 알림을 받고 있어요.',
}

export function SettingsPush() {
  const { me, toast } = useStore()
  const [state, setState] = useState<PushState>(), [busy, setBusy] = useState(false)
  useEffect(() => {
    const look = () => void pushState().then(setState)
    look(); document.addEventListener('visibilitychange', look) // 폰 설정을 바꾸고 돌아왔을 때
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
  const run = async (fn: () => Promise<void>, fail: string) => { setBusy(true); try { await fn() } catch (e) { console.error(e); toast(fail) } setBusy(false) }
  const usable = state === 'on' || state === 'off'
  return <Page title="알림">
    {state && <section className="sets push"><label className="toggle"><span>새 기록 알림</span><input type="checkbox" role="switch" checked={state === 'on'} disabled={!usable || busy}
      onChange={e => { const on = e.target.checked; void run(async () => { if (on) setState(await pushOn(me)); else { await pushOff(); setState('off') } }, '알림 설정을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.') }} /></label>
      <p className="hint">{TEXT[state]}</p></section>}
    {state === 'on' && <button className="btn wide" disabled={busy} onClick={() => void run(async () => { const { sent } = await pushTest(); toast(sent ? '시험 알림을 보냈어요.' : '알림을 받을 폰을 찾지 못했어요. 알림을 껐다가 다시 켜 주세요.') }, '시험 알림을 보내지 못했어요.')}>시험 알림 보내기</button>}
    {usable && <p className="hint">알림은 폰마다 따로 켜야 해요. 잠금 화면에는 제목만 보이고 일기나 메모의 내용은 나오지 않아요.</p>}</Page>
}
