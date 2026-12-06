import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadTossPayments } from '@tosspayments/tosspayments-sdk'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { errorMessage, fmtWon } from '../lib/format'

const TOSS_CLIENT_KEY = import.meta.env.VITE_TOSS_CLIENT_KEY

export default function Plans() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    supabase.from('plans').select('*').eq('active', true).order('price')
      .then(({ data, error }) => {
        if (error) setError(errorMessage(error))
        else setPlans(data ?? [])
        setLoading(false)
      })
  }, [])

  async function buy(plan) {
    if (!user) { navigate('/login', { state: { from: '/plans' } }); return }
    if (!TOSS_CLIENT_KEY) { setError('결제 설정(VITE_TOSS_CLIENT_KEY)이 아직 완료되지 않았습니다.'); return }

    setBusyId(plan.id); setError('')
    try {
      // 1) 서버에 주문을 만들고(금액은 서버가 정함) 주문번호를 받습니다.
      const { data: order, error: orderError } = await supabase.rpc('create_order', { p_plan_id: plan.id })
      if (orderError) throw orderError

      // 2) 토스페이먼츠 결제창을 엽니다. 결제가 끝나면 successUrl 로 이동합니다.
      const tossPayments = await loadTossPayments(TOSS_CLIENT_KEY)
      const payment = tossPayments.payment({ customerKey: user.id })
      await payment.requestPayment({
        method: 'CARD',
        amount: { currency: 'KRW', value: order.amount },
        orderId: order.order_id,
        orderName: order.order_name,
        successUrl: window.location.origin + '/payment/success',
        failUrl: window.location.origin + '/payment/fail',
        customerEmail: user.email,
        customerName: profile?.name || undefined,
      })
    } catch (e) {
      // 사용자가 결제창을 닫은 경우는 오류로 표시하지 않습니다.
      if (e?.code !== 'USER_CANCEL' && e?.code !== 'PAY_PROCESS_CANCELED') setError(errorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>수강권</h1>
        <p className="muted">수강권을 구매하면 시간표에서 수업을 예약할 수 있습니다. 예약 1건당 1회가 차감됩니다.</p>
      </div>
      {error && <p className="error">{error}</p>}
      {loading && <p className="muted center">불러오는 중…</p>}
      {!loading && plans.length === 0 && !error && (
        <div className="card center muted">현재 판매 중인 수강권이 없습니다.</div>
      )}
      <div className="grid">
        {plans.map((p) => (
          <div key={p.id} className="card plan">
            <h2>{p.name}</h2>
            <p className="price">{fmtWon(p.price)}</p>
            <p className="muted small">
              {p.sessions}회 · 구매일로부터 {p.valid_days}일간 사용
              {p.sessions > 1 && <> · 회당 {fmtWon(Math.round(p.price / p.sessions))}</>}
            </p>
            <button className="btn primary" disabled={busyId !== null} onClick={() => buy(p)}>
              {busyId === p.id ? '결제창 여는 중…' : '카드로 결제하기'}
            </button>
          </div>
        ))}
      </div>
      <p className="muted small">환불은 스튜디오로 문의해 주세요.</p>
    </div>
  )
}
