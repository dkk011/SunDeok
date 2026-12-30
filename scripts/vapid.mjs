// 알림 열쇠 한 쌍을 만들어 .env.local에 적는다. 이미 있으면 그대로 둔다. 바꾸면 두 폰에서 알림을 다시 켜야 한다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import * as webpush from 'web-push'
const file = '.env.local', old = existsSync(file) ? readFileSync(file, 'utf8') : ''
if (/^VAPID_PRIVATE_KEY=.+/m.test(old)) console.log('이미 열쇠가 있어요.')
else {
  const k = webpush.generateVAPIDKeys()
  writeFileSync(file, `${old.replace(/\s*$/, '\n')}VITE_VAPID_PUBLIC_KEY=${k.publicKey}\nVAPID_PRIVATE_KEY=${k.privateKey}\n`)
  console.log('.env.local에 열쇠 두 개를 적었어요.')
}
