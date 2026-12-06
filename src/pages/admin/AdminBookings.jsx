import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { addDays, errorMessage, fmtDate, fmtTime, toDateInput } from '../../lib/format'

// 날짜별로 수업과 예약자 명단을 보고, 예약을 대신 취소할 수 있습니다.
export default function AdminBookings() {
  const [date, setDate] = useState(() => toDateInput(new Date()))
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!date) return
    setError('')
    const from = new Date(date + 'T00:00:00')
    const { data, error } = await supabase
      .from('classes')
      .select('*, bookings(id, status, created_at, profiles(name, phone, email))')
      .gte('starts_at', from.toISOString())
      .lt('starts_at', addDays(from, 1).toISOString())
      .order('starts_at')
    if (error) setError(errorMessage(error))
    else setClasses(data ?? [])
    setLoading(false)
  }, [date])

  useEffect(() => { setLoading(true); load() }, [load])

  function shift(n) {
    setDate(toDateInput(addDays(new Date(date + 'T00:00:00'), n)))
  }

  async function cancelBooking(booking) {
    const who = booking.profiles?.name || '회원'
    if (!window.confirm(`${who} 님의 예약을 취소할까요? 수강권 1회가 복구됩니다.`)) return
    const { error } = await supabase.rpc('cancel_booking', { p_booking_id: booking.id })
    if (error) alert(errorMessage(error))
    load()
  }

  return (
    <div>
      <div className="toolbar">
        <button className="btn small" onClick={() => shift(-1)}>← 전날</button>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <button className="btn small" onClick={() => shift(1)}>다음날 →</button>
        <button className="btn small" onClick={() => setDate(toDateInput(new Date()))}>오늘</button>
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted center">불러오는 중…</p>}
      {!loading && !error && classes.length === 0 && (
        <div className="card center muted">{date && fmtDate(date + 'T00:00:00')}에는 수업이 없습니다.</div>
      )}

      {classes.map((c) => {
        const booked = c.bookings.filter((b) => b.status === 'booked')
        const cancelled = c.bookings.filter((b) => b.status === 'cancelled')
        return (
          <section key={c.id} className="card">
            <h2>
              {fmtTime(c.starts_at)} {c.title}
              {c.status === 'cancelled' && <span className="badge gray">폐강</span>}
            </h2>
            <p className="muted small">
              {c.instructor && <>{c.instructor} 강사 · </>}예약 {booked.length}/{c.capacity}명
              {cancelled.length > 0 && <> · 취소 {cancelled.length}건</>}
            </p>
            {booked.length === 0 && <p className="muted">예약자가 없습니다.</p>}
            <ul className="list">
              {booked.map((b) => (
                <li key={b.id} className="row">
                  <div className="row-main">
                    <div className="row-title">{b.profiles?.name || '(이름 없음)'}</div>
                    <div className="muted small">{b.profiles?.phone} · {b.profiles?.email}</div>
                  </div>
                  <div className="row-action">
                    <button className="btn small" onClick={() => cancelBooking(b)}>예약 취소</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
