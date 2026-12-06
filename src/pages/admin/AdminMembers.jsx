import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { addDays, errorMessage, fmtDate } from '../../lib/format'

// 회원 목록, 회원별 수강권 확인 / 직접 지급(현금·계좌이체 결제 등) / 남은 횟수 수정
export default function AdminMembers() {
  const [members, setMembers] = useState([])
  const [plans, setPlans] = useState([])
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState(null)
  const [planId, setPlanId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const [m, p] = await Promise.all([
      supabase.from('profiles').select('*, passes(*)').order('created_at', { ascending: false }),
      supabase.from('plans').select('*').order('price'),
    ])
    const firstError = m.error || p.error
    if (firstError) setError(errorMessage(firstError))
    setMembers(m.data ?? [])
    setPlans(p.data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return members
    return members.filter((m) =>
      [m.name, m.phone, m.email].some((v) => (v || '').toLowerCase().includes(q)))
  }, [members, query])

  const now = new Date()
  const credits = (m) => m.passes
    .filter((p) => p.remaining > 0 && new Date(p.expires_at) > now)
    .reduce((sum, p) => sum + p.remaining, 0)

  async function grantPass(member) {
    const plan = plans.find((p) => p.id === planId)
    if (!plan) { alert('지급할 수강권 상품을 선택해 주세요.'); return }
    if (!window.confirm(`${member.name || member.email} 님에게 "${plan.name}"을(를) 지급할까요?\n(온라인 결제 없이 지급됩니다)`)) return
    const { error } = await supabase.from('passes').insert({
      user_id: member.id,
      plan_id: plan.id,
      name: plan.name + ' (직접 지급)',
      total: plan.sessions,
      remaining: plan.sessions,
      expires_at: addDays(new Date(), plan.valid_days).toISOString(),
    })
    if (error) alert(errorMessage(error))
    load()
  }

  async function editRemaining(pass) {
    const input = window.prompt(`남은 횟수를 입력하세요 (0 ~ ${pass.total})`, String(pass.remaining))
    if (input === null) return
    const n = Number(input)
    if (!Number.isInteger(n) || n < 0 || n > pass.total) { alert('올바른 숫자를 입력해 주세요.'); return }
    const { error } = await supabase.from('passes').update({ remaining: n }).eq('id', pass.id)
    if (error) alert(errorMessage(error))
    load()
  }

  async function extend(pass) {
    const input = window.prompt('만료일을 며칠 연장할까요?', '7')
    if (input === null) return
    const n = Number(input)
    if (!Number.isInteger(n) || n <= 0 || n > 365) { alert('1~365 사이 숫자를 입력해 주세요.'); return }
    const { error } = await supabase.from('passes')
      .update({ expires_at: addDays(new Date(pass.expires_at), n).toISOString() }).eq('id', pass.id)
    if (error) alert(errorMessage(error))
    load()
  }

  if (loading) return <p className="muted center">불러오는 중…</p>

  return (
    <div>
      <div className="toolbar">
        <input placeholder="이름, 연락처, 이메일 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
        <span className="muted small">총 {filtered.length}명</span>
      </div>
      {error && <p className="error">{error}</p>}

      <ul className="list card">
        {filtered.length === 0 && <li className="muted center">회원이 없습니다.</li>}
        {filtered.map((m) => (
          <li key={m.id}>
            <div className="row">
              <div className="row-main">
                <div className="row-title">
                  {m.name || '(이름 없음)'}
                  {m.role === 'admin' && <span className="badge green">관리자</span>}
                </div>
                <div className="muted small">{m.phone} · {m.email} · 가입 {fmtDate(m.created_at)}</div>
              </div>
              <div className="row-action">
                <span className="muted small">잔여 {credits(m)}회</span>{' '}
                <button className="btn small" onClick={() => setOpenId(openId === m.id ? null : m.id)}>
                  {openId === m.id ? '닫기' : '수강권'}
                </button>
              </div>
            </div>

            {openId === m.id && (
              <div className="sub">
                {m.passes.length === 0 && <p className="muted small">보유한 수강권이 없습니다.</p>}
                <ul className="list">
                  {[...m.passes].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map((p) => (
                    <li key={p.id} className="row">
                      <div className="row-main">
                        <div>{p.name}</div>
                        <div className="muted small">
                          {p.remaining}/{p.total}회 남음 · {fmtDate(p.expires_at)}까지
                          {new Date(p.expires_at) <= now && ' (만료)'}
                        </div>
                      </div>
                      <div className="row-action">
                        <button className="btn small" onClick={() => editRemaining(p)}>횟수 수정</button>{' '}
                        <button className="btn small" onClick={() => extend(p)}>기간 연장</button>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="toolbar">
                  <select value={planId} onChange={(e) => setPlanId(e.target.value)}>
                    <option value="">지급할 수강권 선택</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sessions}회 / {p.valid_days}일)</option>
                    ))}
                  </select>
                  <button className="btn small primary" onClick={() => grantPass(m)}>직접 지급</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
