import type { Kind } from './types'
export type FieldType = 'text' | 'textarea' | 'date' | 'time' | 'money' | 'who' | 'slot' | 'choice' | 'rating' | 'toggle' | 'photo' | 'photos' | 'url' | 'region'
export interface Field { key: string; label: string; type: FieldType; required?: boolean; options?: string[]; hint?: string; /** 이 항목이 켜져 있으면 묻지 않는다 */ unless?: string }
const f = (key: string, label: string, type: FieldType, more: Partial<Field> = {}): Field => ({ key, label, type, ...more })

type FormKind = Exclude<Kind, 'settings' | 'habitlog'>
/** 입력 화면은 전부 이 표에서 만들어진다. 항목을 추가하려면 여기와 types.ts만 고치면 된다. */
export const FORMS: Record<FormKind, { name: string; fields: Field[] }> = {
  event: { name: '일정', fields: [f('title', '무슨 일정인가요', 'text', { required: true }), f('date', '날짜', 'date', { required: true }), f('end', '끝나는 날', 'date', { hint: '여행처럼 여러 날일 때만' }), f('time', '시간', 'time'), f('who', '누구 일정', 'who'), f('isDate', '데이트하는 날', 'toggle'), f('photo', '사진', 'photo'), f('memo', '메모', 'textarea')] },
  anniv: { name: '기념일', fields: [f('title', '이름', 'text', { required: true }), f('date', '날짜', 'date', { required: true }), f('yearly', '매년 반복', 'toggle')] },
  bucket: { name: '버킷리스트', fields: [f('title', '같이 해보고 싶은 것', 'text', { required: true })] },
  place: { name: '다녀온 곳', fields: [f('region', '지역', 'region', { required: true }), f('title', '장소', 'text', { required: true }), f('wish', '가보고 싶은 곳', 'toggle'), f('date', '날짜', 'date', { required: true, unless: 'wish' }), f('photo', '사진', 'photo'), f('memo', '메모', 'textarea')] },
  photo: { name: '사진', fields: [f('photo', '사진', 'photo', { required: true }), f('date', '날짜', 'date', { required: true }), f('caption', '한 줄 설명', 'text')] },
  diary: { name: '일기', fields: [f('date', '날짜', 'date', { required: true }), f('title', '제목', 'text', { required: true }), f('body', '내용', 'textarea', { required: true }), f('photos', '사진', 'photos', { hint: '첫 번째 사진이 대표로 보여요' })] },
  stop: { name: '들를 곳', fields: [f('title', '어디에 가나요', 'text', { required: true }), f('date', '날짜', 'date', { required: true }), f('time', '시간', 'time'), f('link', '지도 링크', 'url'), f('memo', '메모', 'textarea')] },
  culture: { name: '본 것', fields: [f('title', '제목', 'text', { required: true }), f('type', '종류', 'choice', { options: ['영화', '드라마', '전시', '공연', '책', '게임'] }), f('date', '날짜', 'date', { required: true }), f('rating', '별점', 'rating'), f('memo', '감상', 'textarea')] },
  habit: { name: '습관', fields: [f('title', '매일 해볼 것', 'text', { required: true })] },
  food: { name: '맛집', fields: [f('title', '가게 이름', 'text', { required: true }), f('area', '동네', 'text'), f('visited', '가본 곳', 'toggle'), f('rating', '별점', 'rating'), f('link', '지도 링크', 'url'), f('memo', '메모', 'textarea')] },
  money: { name: '지출', fields: [f('amount', '금액', 'money', { required: true }), f('title', '어디에 썼나요', 'text', { required: true }), f('category', '분류', 'choice', { options: ['식사', '카페', '놀거리', '교통', '선물', '여행', '기타'] }), f('paidBy', '낸 사람', 'slot'), f('date', '날짜', 'date', { required: true })] },
  note: { name: '메모', fields: [f('title', '제목', 'text', { required: true }), f('body', '내용', 'textarea')] },
}
export type { FormKind }
