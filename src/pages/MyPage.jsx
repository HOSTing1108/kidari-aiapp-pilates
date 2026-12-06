import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { CANCEL_HOURS, errorMessage, fmtDate, fmtDateTime, fmtWon } from '../lib/format'

export default function MyPage() {
  const { user, profile, refreshProfile } = useAuth()
  const [passes, setPasses] = useState([])
  const [bookings, setBookings] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: profile?.name ?? '', phone: profile?.phone ?? '' })
  const [saved, setSaved] = useState('')

  const load = useCallback(async () => {
    const [p, b, pay] = await Promise.all([
      supabase.from('passes').select('*').eq('user_id', user.id).order('expires_at'),
      supabase.from('bookings')
        .select('id, status, created_at, classes(id, title, instructor, starts_at, status)')
        .eq('user_id', user.id).order('created_at', { ascending: false }).limit(100),
      supabase.from('payments').select('id, order_name, amount, approved_at')
        .eq('user_id', user.id).eq('status', 'paid').order('approved_at', { ascending: false }).limit(20),
    ])
    const firstError = p.error || b.error || pay.error
    if (firstError) setError(errorMessage(firstError))
    setPasses(p.data ?? [])
    setBookings(b.data ?? [])
    setPayments(pay.data ?? [])
    setLoading(false)
  }, [user.id])

  useEffect(() => { load() }, [load])

  async function cancel(booking) {
    if (!window.confirm('예약을 취소할까요? 사용한 수강권 1회는 복구됩니다.')) return
    const { error } = await supabase.rpc('cancel_booking', { p_booking_id: booking.id })
    if (error) alert(errorMessage(error))
    load()
  }

  async function saveProfile(e) {
    e.preventDefault()
    setSaved('')
    const { error } = await supabase.from('profiles')
      .update({ name: form.name.trim(), phone: form.phone.trim() }).eq('id', user.id)
    if (error) { setSaved(errorMessage(error)); return }
    await refreshProfile()
    setSaved('저장되었습니다.')
  }

  const now = new Date()
  const byStart = (a, b) => new Date(a.classes.starts_at) - new Date(b.classes.starts_at)
  const upcoming = bookings
    .filter((b) => b.status === 'booked' && b.classes && new Date(b.classes.starts_at) > now)
    .sort(byStart)
  const history = bookings
    .filter((b) => !upcoming.includes(b) && b.classes)
    .sort((a, b) => byStart(b, a))
  const activePasses = passes.filter((p) => p.remaining > 0 && new Date(p.expires_at) > now)
  const oldPasses = passes.filter((p) => !activePasses.includes(p))

  if (loading) return <p className="muted center">불러오는 중…</p>

  return (
    <div>
      <div className="page-head"><h1>마이페이지</h1></div>
      {error && <p className="error">{error}</p>}

      <section className="card">
        <h2>내 수강권</h2>
        {activePasses.length === 0 && (
          <p className="muted">사용 가능한 수강권이 없습니다. <Link to="/plans">수강권 구매하기</Link></p>
        )}
        <ul className="list">
          {activePasses.map((p) => (
            <li key={p.id} className="row">
              <div className="row-main">
                <div className="row-title">{p.name}</div>
                <div className="muted small">{fmtDate(p.expires_at)}까지</div>
              </div>
              <div className="row-action"><strong>{p.remaining}</strong> / {p.total}회 남음</div>
            </li>
          ))}
        </ul>
        {oldPasses.length > 0 && (
          <details>
            <summary className="muted small">지난 수강권 {oldPasses.length}개</summary>
            <ul className="list">
              {oldPasses.map((p) => (
                <li key={p.id} className="row muted">
                  <div className="row-main">{p.name} <span className="small">({fmtDate(p.expires_at)} 만료)</span></div>
                  <div className="row-action">{p.remaining} / {p.total}회</div>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="card">
        <h2>예약한 수업</h2>
        {upcoming.length === 0 && <p className="muted">예정된 예약이 없습니다. <Link to="/">시간표 보기</Link></p>}
        <ul className="list">
          {upcoming.map((b) => (
            <li key={b.id} className="row">
              <div className="row-main">
                <div className="row-title">{b.classes.title}</div>
                <div className="muted small">
                  {fmtDateTime(b.classes.starts_at)}{b.classes.instructor && <> · {b.classes.instructor} 강사</>}
                </div>
              </div>
              <div className="row-action">
                <button className="btn small" onClick={() => cancel(b)}>예약 취소</button>
              </div>
            </li>
          ))}
        </ul>
        <p className="muted small">예약 취소는 수업 시작 {CANCEL_HOURS}시간 전까지 가능합니다.</p>
        {history.length > 0 && (
          <details>
            <summary className="muted small">지난 예약 · 취소 내역 {history.length}건</summary>
            <ul className="list">
              {history.map((b) => (
                <li key={b.id} className="row muted">
                  <div className="row-main">{b.classes.title} <span className="small">({fmtDateTime(b.classes.starts_at)})</span></div>
                  <div className="row-action">{b.status === 'cancelled' ? '취소' : '수강 완료'}</div>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {payments.length > 0 && (
        <section className="card">
          <h2>결제 내역</h2>
          <ul className="list">
            {payments.map((p) => (
              <li key={p.id} className="row">
                <div className="row-main">
                  <div className="row-title">{p.order_name}</div>
                  <div className="muted small">{p.approved_at && fmtDateTime(p.approved_at)}</div>
                </div>
                <div className="row-action">{fmtWon(p.amount)}</div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>내 정보</h2>
        <form className="form" onSubmit={saveProfile}>
          <label>이메일<input value={user.email ?? ''} disabled /></label>
          <label>이름
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={50} />
          </label>
          <label>휴대폰 번호
            <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required maxLength={20} />
          </label>
          {saved && <p className="muted small">{saved}</p>}
          <button className="btn">저장</button>
        </form>
      </section>
    </div>
  )
}
