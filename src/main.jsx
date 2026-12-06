import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import { isConfigured } from './lib/supabase'
import './styles.css'

function SetupNotice() {
  return (
    <div className="container">
      <div className="card">
        <h2>설정이 필요합니다</h2>
        <p>
          Supabase 주소와 키가 설정되지 않았습니다. <code>.env</code> 파일(또는 Vercel 환경변수)에{' '}
          <code>VITE_SUPABASE_URL</code>, <code>VITE_SUPABASE_ANON_KEY</code> 를 넣어 주세요.
          자세한 방법은 README.md 를 참고하세요.
        </p>
      </div>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isConfigured ? (
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    ) : (
      <SetupNotice />
    )}
  </React.StrictMode>,
)
