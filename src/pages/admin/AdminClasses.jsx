import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { addDays, errorMessage, fmtDateTime } from '../../lib/format'

const EMPTY = { title: '', instructor: '', date: '', time: '10:00', duration: 50, capacity: 6, weeks: 1 }

// 수업 등록(매주 반복 가능) / 폐강
export default function AdminClasses() {
  const [form, setForm] = useState(EMPTY)
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('classes').select('*, bookings(status)')
      .gte('starts_at', new Date().toISOString())
      .order('starts_at').limit(300)
    if (error) setError(errorMessage(error))
    else setClasses(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function create(e) {
    e.preventDefault()
    setError('')
    const first = new Date(`${form.date}T${form.time}:00`)
    const weeks = Number(form.weeks)
    const duration = Number(form.duration)
    const capacity = Number(form.capacity)
    if (Number.isNaN(first.getTime())) { setError('날짜와 시간을 확인해 주세요.'); return }
    if (first <= new Date()) { setError('지난 시간에는 수업을 등록할 수 없습니다.'); return }
    if (!(weeks >= 1 && weeks <= 26) || !(duration > 0) || !(capacity > 0)) {
      setError('입력한 숫자를 확인해 주세요. (반복은 1~26주)'); return
    }

    const rows = Array.from({ length: weeks }, (_, i) => ({
      title: form.title.trim(),
      instructor: form.instructor.trim(),
      starts_at: addDays(first, i * 7).toISOString(),
      duration_min: duration,
      capacity,
    }))
    setBusy(true)
    const { error } = await supabase.from('classes').insert(rows)
    setBusy(false)
    if (error) { setError(errorMessage(error)); return }
    setForm({ ...form, date: '' })
    load()
  }

  async function cancelClass(c) {
    const count = c.bookings.filter((b) => b.status === 'booked').length
    if (!window.confirm(
      `${fmtDateTime(c.starts_at)} ${c.title} 수업을 폐강할까요?\n` +
      `예약자 ${count}명의 예약이 취소되고 수강권이 복구됩니다. 되돌릴 수 없습니다.\n` +
      '(예약자에게 자동으로 연락이 가지 않으니 따로 안내해 주세요.)')) return
    const { error } = await supabase.rpc('admin_cancel_class', { p_class_id: c.id })
    if (error) alert(errorMessage(error))
    load()
  }

  async function changeCapacity(c) {
    const input = window.prompt('정원을 입력하세요', String(c.capacity))
    if (input === null) return
    const n = Number(input)
    if (!Number.isInteger(n) || n <= 0) { alert('올바른 숫자를 입력해 주세요.'); return }
    const { error } = await supabase.from('classes').update({ capacity: n }).eq('id', c.id)
    if (error) alert(errorMessage(error))
    load()
  }

  return (
    <div>
      <section className="card">
        <h2>수업 등록</h2>
        <form className="form form-grid" onSubmit={create}>
          <label>수업명
            <input value={form.title} onChange={set('title')} required maxLength={50} placeholder="예: 기구 그룹 필라테스" />
          </label>
          <label>강사
            <input value={form.instructor} onChange={set('instructor')} maxLength={30} />
          </label>
          <label>날짜
            <input type="date" value={form.date} onChange={set('date')} required />
          </label>
          <label>시작 시간
            <input type="time" value={form.time} onChange={set('time')} required />
          </label>
          <label>수업 시간(분)
            <input type="number" min="10" max="240" value={form.duration} onChange={set('duration')} required />
          </label>
          <label>정원(명)
            <input type="number" min="1" max="100" value={form.capacity} onChange={set('capacity')} required />
          </label>
          <label>매주 반복(주)
            <input type="number" min="1" max="26" value={form.weeks} onChange={set('weeks')} required />
          </label>
          <div className="form-submit">
            <button className="btn primary" disabled={busy}>{busy ? '등록 중…' : '등록'}</button>
          </div>
        </form>
        <p className="muted small">"매주 반복"을 4로 하면 같은 요일·시간으로 4주치 수업이 한 번에 등록됩니다.</p>
        {error && <p className="error">{error}</p>}
      </section>

      <section className="card">
        <h2>예정된 수업</h2>
        {loading && <p className="muted">불러오는 중…</p>}
        {!loading && classes.length === 0 && <p className="muted">예정된 수업이 없습니다.</p>}
        <ul className="list">
          {classes.map((c) => (
            <li key={c.id} className={'row' + (c.status === 'cancelled' ? ' muted' : '')}>
              <div className="row-main">
                <div className="row-title">
                  {c.title}
                  {c.status === 'cancelled' && <span className="badge gray">폐강</span>}
                </div>
                <div className="muted small">
                  {fmtDateTime(c.starts_at)} · {c.instructor && <>{c.instructor} 강사 · </>}
                  예약 {c.bookings.filter((b) => b.status === 'booked').length}/{c.capacity}명
                </div>
              </div>
              {c.status === 'open' && (
                <div className="row-action">
                  <button className="btn small" onClick={() => changeCapacity(c)}>정원 변경</button>{' '}
                  <button className="btn small danger" onClick={() => cancelClass(c)}>폐강</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
