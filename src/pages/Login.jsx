import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../lib/format'

export default function Login() {
  const { user } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  if (user) return <Navigate to={location.state?.from || '/'} replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setError(errorMessage(error))
    setBusy(false)
  }

  async function handleForgot() {
    setError(''); setNotice('')
    if (!email.trim()) { setError('비밀번호를 재설정할 이메일을 먼저 입력해 주세요.'); return }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + '/reset-password',
    })
    if (error) setError(errorMessage(error))
    else setNotice('가입된 이메일이라면 비밀번호 재설정 메일이 발송됩니다. 메일함을 확인해 주세요.')
  }

  return (
    <div className="card narrow">
      <h1>로그인</h1>
      <form onSubmit={handleSubmit} className="form">
        <label>이메일
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>비밀번호
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        {error && <p className="error">{error}</p>}
        {notice && <p className="success">{notice}</p>}
        <button className="btn primary" disabled={busy}>{busy ? '로그인 중…' : '로그인'}</button>
      </form>
      <p className="muted small">
        <button type="button" className="link-btn" onClick={handleForgot}>비밀번호를 잊으셨나요?</button>
      </p>
      <p className="muted small">아직 회원이 아니신가요? <Link to="/signup">회원가입</Link></p>
    </div>
  )
}
