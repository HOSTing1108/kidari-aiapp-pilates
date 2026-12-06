import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { CANCEL_HOURS, addDays, errorMessage, fmtDate, fmtTime, startOfWeek, toDateInput } from '../lib/format'

export default function Schedule() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const [classes, setClasses] = useState([])
  const [credits, setCredits] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const userId = user?.id

  const load = useCallback(async () => {
    setError('')
    const { data, error } = await supabase.rpc('get_schedule', {
      p_from: weekStart.toISOString(),
      p_to: addDays(weekStart, 7).toISOString(),
    })
    if (error) setError(errorMessage(error))
    else setClasses(data ?? [])

    if (userId) {
      const { data: passes } = await supabase
        .from('passes').select('remaining')
        .eq('user_id', userId).gt('remaining', 0).gt('expires_at', new Date().toISOString())
      setCredits((passes ?? []).reduce((sum, p) => sum + p.remaining, 0))
    } else {
      setCredits(null)
    }
    setLoading(false)
  }, [weekStart, userId])

  useEffect(() => {
    setLoading(true)
    load()
  }, [load])

  const days = useMemo(() => {
    const groups = new Map()
    for (const c of classes) {
      const key = toDateInput(c.starts_at)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(c)
    }
    return [...groups.entries()]
  }, [classes])

  async function book(c) {
    if (!user) { navigate('/login', { state: { from: '/' } }); return }
    if (!window.confirm(`${fmtDate(c.starts_at)} ${fmtTime(c.starts_at)} ${c.title}\n수강권 1회를 사용해 예약할까요?`)) return
    setBusyId(c.id)
    const { error } = await supabase.rpc('book_class', { p_class_id: c.id })
    if (error) alert(errorMessage(error))
    await load()
    setBusyId(null)
  }

  async function cancel(c) {
    if (!window.confirm('예약을 취소할까요? 사용한 수강권 1회는 복구됩니다.')) return
    setBusyId(c.id)
    const { error } = await supabase.rpc('cancel_booking', { p_booking_id: c.my_booking_id })
    if (error) alert(errorMessage(error))
    await load()
    setBusyId(null)
  }

  function renderAction(c) {
    const started = new Date(c.starts_at) <= new Date()
    if (c.status === 'cancelled') return <span className="badge gray">폐강</span>
    if (started) return <span className="badge gray">종료</span>
    if (c.my_booking_id) {
      return (
        <button className="btn small" disabled={busyId === c.id} onClick={() => cancel(c)}>예약 취소</button>
      )
    }
    if (c.booked_count >= c.capacity) return <span className="badge gray">마감</span>
    return (
      <button className="btn primary small" disabled={busyId === c.id} onClick={() => book(c)}>예약하기</button>
    )
  }

  const thisWeek = startOfWeek(new Date()).getTime()

  return (
    <div>
      <div className="page-head">
        <h1>수업 시간표</h1>
        {user && credits !== null && (
          <p className="muted">
            남은 수강권 <strong>{credits}회</strong>
            {credits === 0 && <> · <Link to="/plans">수강권 구매하기</Link></>}
          </p>
        )}
        {!user && <p className="muted">예약하려면 <Link to="/login">로그인</Link>이 필요합니다.</p>}
      </div>

      <div className="week-nav">
        <button className="btn small" onClick={() => setWeekStart(addDays(weekStart, -7))}
          disabled={weekStart.getTime() <= thisWeek}>← 이전 주</button>
        <strong>{fmtDate(weekStart)} ~ {fmtDate(addDays(weekStart, 6))}</strong>
        <button className="btn small" onClick={() => setWeekStart(addDays(weekStart, 7))}>다음 주 →</button>
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted center">불러오는 중…</p>}
      {!loading && !error && days.length === 0 && (
        <div className="card center muted">이번 주에는 등록된 수업이 없습니다.</div>
      )}

      {days.map(([key, list]) => (
        <section key={key} className="day">
          <h2>{fmtDate(list[0].starts_at)}</h2>
          <ul className="list">
            {list.map((c) => (
              <li key={c.id} className={'row' + (c.my_booking_id ? ' mine' : '')}>
                <div className="row-time">{fmtTime(c.starts_at)}</div>
                <div className="row-main">
                  <div className="row-title">
                    {c.title}
                    {c.my_booking_id && c.status === 'open' && <span className="badge green">예약됨</span>}
                  </div>
                  <div className="muted small">
                    {c.instructor && <>{c.instructor} 강사 · </>}{c.duration_min}분 · {c.booked_count}/{c.capacity}명
                  </div>
                </div>
                <div className="row-action">{renderAction(c)}</div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="muted small">예약 취소는 수업 시작 {CANCEL_HOURS}시간 전까지 가능합니다.</p>
    </div>
  )
}
