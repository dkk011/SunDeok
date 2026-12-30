export type Slot = 'a' | 'b'
export type Who = Slot | 'both'

export interface DataMap {
  settings: { nameA: string; nameB: string; start: string; theme: string; tiles: string[]; hidden: string[]
    /** 습관을 늘어놓는 순서. 여기 없는 습관은 만든 순서로 뒤에 붙는다. */ habits?: string[]
    /** 표지 사진 */ photo?: string
    /** 첫 화면 조각의 이름, 크기, 색. 비어 있으면 기본값을 쓴다. */
    looks?: Record<string, { name?: string; wide?: boolean; tint?: string }> }
  event: { title: string; date: string; end?: string; time?: string; who: Who; isDate?: boolean; memo?: string; photo?: string }
  anniv: { title: string; date: string; yearly?: boolean }
  bucket: { title: string; done?: boolean; doneDate?: string }
  place: { region: string; title: string; /** 가보고 싶은 곳. 아직 안 갔으므로 날짜가 없다 */ wish?: boolean; date?: string; memo?: string; photo?: string }
  photo: { photo: string; date: string; caption?: string }
  diary: { title: string; date: string; body: string; photo?: string }
  culture: { title: string; type: string; date: string; rating: number; memo?: string }
  habit: { title: string }
  habitlog: { habit: string; date: string; /** 못 한 날. 없으면 해낸 날 */ failed?: boolean }
  food: { title: string; area?: string; link?: string; rating?: number; memo?: string; visited?: boolean }
  money: { title: string; amount: number; date: string; paidBy: Slot; category: string }
  note: { title: string; body?: string }
}
export type Kind = keyof DataMap
export type Item<K extends Kind = Kind> = {
  [P in K]: { id: string; kind: P; data: DataMap[P]; author: Slot; createdAt: string; updatedAt: string }
}[K]
