import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createStore, del, get, set, values } from 'idb-keyval'
import type { Item, Slot } from './types'

export interface Backend {
  load(): Promise<Item[]>
  save(item: Item): Promise<void>
  remove(id: string): Promise<void>
  subscribe(on: { save(i: Item): void; remove(id: string): void; reconnect(): void }): () => void
  putPhoto(blob: Blob): Promise<string>
  photoUrl(path: string): Promise<string>
  dropPhoto(path: string): Promise<void>
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null

/** 체험 모드: 이 기기의 IndexedDB에만 저장한다. */
export function localBackend(): Backend {
  const items = createStore('sundeok-items', 'items')
  const photos = createStore('sundeok-photos', 'photos')
  return {
    load: () => values<Item>(items),
    save: i => set(i.id, i, items),
    remove: id => del(id, items),
    subscribe: () => () => {},
    async putPhoto(blob) { const id = crypto.randomUUID(); await set(id, await blob.arrayBuffer(), photos); return id },
    async photoUrl(path) {
      const b = await get<ArrayBuffer>(path, photos) // WebKit은 Blob을 그대로 저장하지 못할 때가 있어 바이트로 둔다
      if (!b) throw new Error('사진을 찾을 수 없어요')
      return URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }))
    },
    dropPhoto: path => del(path, photos),
  }
}

interface Row { id: string; kind: string; data: unknown; author: Slot; created_at: string; updated_at: string }
const fromRow = (r: Row) => ({ id: r.id, kind: r.kind, data: r.data, author: r.author, createdAt: r.created_at, updatedAt: r.updated_at }) as Item

export function remoteBackend(db: SupabaseClient): Backend {
  const bucket = db.storage.from('photos')
  return {
    async load() {
      // Supabase는 한 번에 최대 1000줄만 돌려주므로 끝까지 나눠 읽는다.
      const all: Item[] = []
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db.from('items').select('*').order('id').range(from, from + 999)
        if (error) throw error
        all.push(...(data as Row[]).map(fromRow))
        if (data.length < 1000) return all
      }
    },
    async save(i) {
      const { error } = await db.from('items').upsert({ id: i.id, kind: i.kind, data: i.data, author: i.author, created_at: i.createdAt })
      if (error) throw error
    },
    async remove(id) { const { error } = await db.from('items').delete().eq('id', id); if (error) throw error },
    subscribe(on) {
      let joined = false
      const ch = db.channel('items').on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, p => {
        if (p.eventType === 'DELETE') on.remove((p.old as Row).id)
        else on.save(fromRow(p.new as Row))
      }).subscribe(status => {
        if (status === 'SUBSCRIBED') { if (joined) on.reconnect(); joined = true }
      })
      return () => { void db.removeChannel(ch) }
    },
    async putPhoto(blob) {
      const path = `${crypto.randomUUID()}.jpg`
      const { error } = await bucket.upload(path, blob, { contentType: 'image/jpeg' })
      if (error) throw error
      return path
    },
    async photoUrl(path) {
      const { data, error } = await bucket.createSignedUrl(path, 86400)
      if (error) throw error
      return data.signedUrl
    },
    async dropPhoto(path) { const { error } = await bucket.remove([path]); if (error) throw error },
  }
}
