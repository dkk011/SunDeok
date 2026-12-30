export type Slot = 'a' | 'b'
export type Who = Slot | 'both'

/** 날씨를 볼 동네. 좌표는 약 1km 단위로 뭉뚱그린 값이다 */
export interface Home { name: string; lat: number; lon: number }

export interface DataMap {
  settings: { nameA: string; nameB: string; start: string; theme: string; tiles: string[]; hidden: string[]
    /** 습관을 늘어놓는 순서. 여기 없는 습관은 만든 순서로 뒤에 붙는다. */ habits?: string[]
    /** 두 사람이 사는 동네 */ homes?: Partial<Record<Slot, Home>>
    /** 표지 사진 */ photo?: string
    /** 첫 화면 조각의 이름, 크기, 색. 비어 있으면 기본값을 쓴다. */
    looks?: Record<string, { name?: string; wide?: boolean; tint?: string }> }
  event: { title: string; date: string; end?: string; time?: string; who: Who; isDate?: boolean; memo?: string; photo?: string }
  anniv: { title: string; date: string; yearly?: boolean }
  bucket: { title: string; done?: boolean; doneDate?: string }
  place: { region: string; title: string; /** 가보고 싶은 곳. 아직 안 갔으므로 날짜가 없다 */ wish?: boolean; date?: string; memo?: string; photo?: string }
  photo: { photo: string; date: string; caption?: string }
  diary: { title: string; date: string; body: string; /** 대표 사진. 항상 photos의 첫 장이다 */ photo?: string; /** 사진 전체. 예전 일기에는 없다 */ photos?: string[] }
  /** 데이트 경로에서 들를 곳 하나 */
  stop: { title: string; date: string; time?: string; link?: string; memo?: string; order?: number; done?: boolean }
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
