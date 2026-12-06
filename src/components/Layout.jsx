import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { STUDIO_NAME } from '../lib/format'

export default function Layout() {
  const { user, isAdmin, signOut } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    await signOut()
    navigate('/')
  }

  return (
    <>
      <header className="header">
        <div className="header-inner">
          <NavLink to="/" className="brand">{STUDIO_NAME}</NavLink>
          <nav className="nav">
            <NavLink to="/" end>시간표</NavLink>
            <NavLink to="/plans">수강권</NavLink>
            {user && <NavLink to="/my">마이페이지</NavLink>}
            {isAdmin && <NavLink to="/admin">관리자</NavLink>}
            {user
              ? <button className="link-btn" onClick={handleSignOut}>로그아웃</button>
              : <NavLink to="/login">로그인</NavLink>}
          </nav>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
      <footer className="footer">© {new Date().getFullYear()} {STUDIO_NAME}</footer>
    </>
  )
}
