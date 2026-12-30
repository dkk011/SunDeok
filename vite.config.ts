import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// e2e 모드는 .env.local을 읽지 않아 실제 Supabase에 연결되지 않는다.
export default defineConfig(({ mode }) => ({ plugins: [react()], envDir: mode === 'e2e' ? 'tests' : undefined }))
