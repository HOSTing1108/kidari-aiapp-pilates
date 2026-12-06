// 회원이 직접 취소할 수 있는 마감 시간(수업 시작 N시간 전).
// 바꾸려면 supabase/schema.sql 의 cancel_booking 함수 안 '6 hours' 도 함께 바꿔야 합니다.
export const CANCEL_HOURS = 6

export const STUDIO_NAME = import.meta.env.VITE_STUDIO_NAME || '필라테스 스튜디오'

const TZ = 'Asia/Seoul'

export function fmtDate(value) {
  return new Date(value).toLocaleDateString('ko-KR', {
    timeZone: TZ, month: 'long', day: 'numeric', weekday: 'short',
  })
}

export function fmtTime(value) {
  return new Date(value).toLocaleTimeString('ko-KR', {
    timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false,
  })
}

export function fmtDateTime(value) {
  return `${fmtDate(value)} ${fmtTime(value)}`
}

export function fmtWon(n) {
  return Number(n).toLocaleString('ko-KR') + '원'
}

// 그 주의 월요일 0시
export function startOfWeek(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const day = d.getDay() // 0 = 일요일
  d.setDate(d.getDate() - (day === 0 ? 6 : day - 1))
  return d
}

export function addDays(date, n) {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}

// <input type="date"> 용 YYYY-MM-DD (브라우저 현지 시간 기준)
export function toDateInput(date) {
  const d = new Date(date)
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function errorMessage(error) {
  const msg = error?.message || ''
  if (msg.includes('Invalid login credentials')) return '이메일 또는 비밀번호가 올바르지 않습니다.'
  if (msg.includes('Email not confirmed')) return '이메일 인증이 아직 완료되지 않았습니다. 메일함을 확인해 주세요.'
  if (msg.includes('User already registered')) return '이미 가입된 이메일입니다.'
  if (msg.includes('Password should be')) return '비밀번호는 8자 이상으로 입력해 주세요.'
  if (msg.includes('rate limit')) return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.'
  if (msg.includes('Failed to fetch')) return '네트워크 연결을 확인해 주세요.'
  return msg || '오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
}
