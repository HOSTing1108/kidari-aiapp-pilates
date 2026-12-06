import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../lib/format'

export default function Signup() {
  const { user } = useAuth()
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '', password2: '' })
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  if (user) return <Navigate to="/" replace />

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (form.password.length < 8) { setError('비밀번호는 8자 이상으로 입력해 주세요.'); return }
    if (form.password !== form.password2) { setError('비밀번호가 서로 다릅니다.'); return }
    if (!agree) { setError('개인정보 수집·이용에 동의해 주세요.'); return }

    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        data: { name: form.name.trim(), phone: form.phone.trim() },
        emailRedirectTo: window.location.origin,
      },
    })
    setBusy(false)
    if (error) { setError(errorMessage(error)); return }
    // 이메일 인증이 켜져 있으면 session 이 없고, 꺼져 있으면 바로 로그인됩니다.
    if (!data.session) setDone(true)
  }

  if (done) {
    return (
      <div className="card narrow">
        <h1>메일함을 확인해 주세요</h1>
        <p>{form.email} 주소로 인증 메일을 보냈습니다. 메일 안의 링크를 누르면 가입이 완료됩니다.</p>
        <p className="muted small">메일이 보이지 않으면 스팸함도 확인해 주세요. 이미 가입된 이메일이라면 메일이 오지 않을 수 있습니다.</p>
        <Link className="btn" to="/login">로그인 화면으로</Link>
      </div>
    )
  }

  return (
    <div className="card narrow">
      <h1>회원가입</h1>
      <form onSubmit={handleSubmit} className="form">
        <label>이름
          <input value={form.name} onChange={set('name')} required maxLength={50} autoComplete="name" />
        </label>
        <label>휴대폰 번호
          <input type="tel" value={form.phone} onChange={set('phone')} required maxLength={20} placeholder="010-0000-0000" autoComplete="tel" />
        </label>
        <label>이메일
          <input type="email" value={form.email} onChange={set('email')} required autoComplete="email" />
        </label>
        <label>비밀번호 (8자 이상)
          <input type="password" value={form.password} onChange={set('password')} required minLength={8} autoComplete="new-password" />
        </label>
        <label>비밀번호 확인
          <input type="password" value={form.password2} onChange={set('password2')} required autoComplete="new-password" />
        </label>
        <label className="check">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>예약 관리와 연락을 위한 개인정보(이름, 휴대폰 번호, 이메일) 수집·이용에 동의합니다.</span>
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? '가입 중…' : '가입하기'}</button>
      </form>
      <p className="muted small">이미 회원이신가요? <Link to="/login">로그인</Link></p>
    </div>
  )
}
