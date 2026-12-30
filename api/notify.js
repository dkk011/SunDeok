import { createClient } from '@supabase/supabase-js'
import * as webpush from 'web-push'
import { createHandler } from './_notify.js'

const env = process.env
export const POST = createHandler({
  env,
  connect: token => createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } },
  }),
  send: (sub, payload) => webpush.sendNotification(sub, payload, {
    TTL: 86400, urgency: 'normal', timeout: 8000,
    vapidDetails: { subject: 'https://sun-deok.vercel.app', publicKey: env.VITE_VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY },
  }),
})
