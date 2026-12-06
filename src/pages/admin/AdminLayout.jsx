import { NavLink, Outlet } from 'react-router-dom'

export default function AdminLayout() {
  return (
    <div>
      <div className="page-head"><h1>관리자</h1></div>
      <nav className="tabs">
        <NavLink to="/admin" end>예약 관리</NavLink>
        <NavLink to="/admin/members">회원 관리</NavLink>
        <NavLink to="/admin/classes">수업 관리</NavLink>
        <NavLink to="/admin/plans">수강권 상품</NavLink>
      </nav>
      <Outlet />
    </div>
  )
}
