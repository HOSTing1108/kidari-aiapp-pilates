import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { errorMessage, fmtWon } from '../../lib/format'

const EMPTY = { name: '', sessions: 10, price: '', valid_days: 60 }

// 수강권 상품 등록 / 판매 중지. (이미 판매된 내역 보존을 위해 삭제 대신 "판매 중지"만 가능합니다)
export default function AdminPlans() {
  const [plans, setPlans] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('plans').select('*').order('price')
    if (error) setError(errorMessage(error))
    else setPlans(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function create(e) {
    e.preventDefault()
    setError('')
    const row = {
      name: form.name.trim(),
      sessions: Number(form.sessions),
      price: Number(form.price),
      valid_days: Number(form.valid_days),
    }
    if (![row.sessions, row.price, row.valid_days].every((n) => Number.isInteger(n) && n > 0)) {
      setError('횟수, 가격, 사용 기간은 1 이상의 숫자로 입력해 주세요.'); return
    }
    const { error } = await supabase.from('plans').insert(row)
    if (error) { setError(errorMessage(error)); return }
    setForm(EMPTY)
    load()
  }

  async function toggle(plan) {
    const { error } = await supabase.from('plans').update({ active: !plan.active }).eq('id', plan.id)
    if (error) alert(errorMessage(error))
    load()
  }

  return (
    <div>
      <section className="card">
        <h2>수강권 상품 등록</h2>
        <form className="form form-grid" onSubmit={create}>
          <label>상품명
            <input value={form.name} onChange={set('name')} required maxLength={50} placeholder="예: 그룹 10회권" />
          </label>
          <label>횟수
            <input type="number" min="1" value={form.sessions} onChange={set('sessions')} required />
          </label>
          <label>가격(원)
            <input type="number" min="100" step="100" value={form.price} onChange={set('price')} required />
          </label>
          <label>사용 기간(일)
            <input type="number" min="1" value={form.valid_days} onChange={set('valid_days')} required />
          </label>
          <div className="form-submit"><button className="btn primary">등록</button></div>
        </form>
        <p className="muted small">가격을 바꾸려면 기존 상품을 판매 중지하고 새 상품을 등록하세요.</p>
        {error && <p className="error">{error}</p>}
      </section>

      <section className="card">
        <h2>상품 목록</h2>
        {loading && <p className="muted">불러오는 중…</p>}
        <ul className="list">
          {plans.map((p) => (
            <li key={p.id} className={'row' + (p.active ? '' : ' muted')}>
              <div className="row-main">
                <div className="row-title">
                  {p.name} {!p.active && <span className="badge gray">판매 중지</span>}
                </div>
                <div className="muted small">{p.sessions}회 · {p.valid_days}일 · {fmtWon(p.price)}</div>
              </div>
              <div className="row-action">
                <button className="btn small" onClick={() => toggle(p)}>{p.active ? '판매 중지' : '판매 재개'}</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
