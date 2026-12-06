import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// 토스 결제창에서 결제를 마치면 이 화면으로 돌아옵니다.
// 여기서 서버(Edge Function)에 "승인"을 요청해야 실제로 결제가 완료되고 수강권이 지급됩니다.
export default function PaymentSuccess() {
  const [params] = useSearchParams()
  const [state, setState] = useState('working') // working | done | error
  const [message, setMessage] = useState('')
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    const paymentKey = params.get('paymentKey')
    const orderId = params.get('orderId')
    const amount = Number(params.get('amount'))
    if (!paymentKey || !orderId || !amount) {
      setState('error'); setMessage('결제 정보가 올바르지 않습니다.')
      return
    }

    ;(async () => {
      const { data, error } = await supabase.functions.invoke('confirm-payment', {
        body: { paymentKey, orderId, amount },
      })
      if (error) {
        let msg = '결제 승인 중 오류가 발생했습니다.'
        try {
          const body = await error.context?.json?.()
          if (body?.error) msg = body.error
        } catch { /* 응답 본문이 없으면 기본 문구 사용 */ }
        setState('error'); setMessage(msg)
      } else if (data?.ok) {
        setState('done')
      } else {
        setState('error'); setMessage(data?.error || '결제 승인 중 오류가 발생했습니다.')
      }
    })()
  }, [params])

  if (state === 'working') {
    return (
      <div className="card narrow center">
        <h1>결제 확인 중…</h1>
        <p className="muted">잠시만 기다려 주세요. 이 화면을 닫지 마세요.</p>
      </div>
    )
  }

  if (state === 'error') {
    return (
      <div className="card narrow center">
        <h1>결제를 완료하지 못했습니다</h1>
        <p className="error">{message}</p>
        <p className="muted small">
          새로고침하면 다시 확인합니다. 문제가 계속되면 스튜디오로 문의해 주세요.
        </p>
        <Link className="btn" to="/plans">수강권 화면으로</Link>
      </div>
    )
  }

  return (
    <div className="card narrow center">
      <h1>결제가 완료되었습니다</h1>
      <p>수강권이 지급되었습니다. 이제 수업을 예약해 보세요.</p>
      <div className="btn-row">
        <Link className="btn primary" to="/">시간표 보기</Link>
        <Link className="btn" to="/my">내 수강권 확인</Link>
      </div>
    </div>
  )
}
