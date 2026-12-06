import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../lib/format'

// 비밀번호 재설정 메일의 링크를 누르면 이 화면으로 옵니다(자동으로 로그인된 상태).
export default function ResetPassword() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (loading) return <p className="muted center">불러오는 중…</p>

  if (!user) {
    return (
      <div className="card narrow">
        <h1>비밀번호 재설정</h1>
        <p>링크가 만료되었거나 올바르지 않습니다. 로그인 화면에서 재설정 메일을 다시 요청해 주세요.</p>
        <Link className="btn" to="/login">로그인 화면으로</Link>
      </div>
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (password.length < 8) { setError('비밀번호는 8자 이상으로 입력해 주세요.'); return }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) { setError(errorMessage(error)); return }
    alert('비밀번호가 변경되었습니다.')
    navigate('/')
  }

  return (
    <div className="card narrow">
      <h1>새 비밀번호 설정</h1>
      <form onSubmit={handleSubmit} className="form">
        <label>새 비밀번호 (8자 이상)
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? '변경 중…' : '비밀번호 변경'}</button>
      </form>
    </div>
  )
}
