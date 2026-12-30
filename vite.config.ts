import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// e2e 모드는 .env.local을 읽지 않아 실제 Supabase에 연결되지 않는다.
export default defineConfig(({ mode }) => ({ plugins: [react()],
  // 글꼴 조각은 파일로 둔다. 스타일에 섞이면 안 쓰는 글자까지 처음에 내려받는다.
  build: { assetsInlineLimit: file => /\.woff2?$/.test(file) ? false : undefined },
  envDir: mode === 'e2e' ? 'tests' : undefined }))
