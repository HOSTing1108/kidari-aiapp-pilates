import { Link, useSearchParams } from 'react-router-dom'

export default function PaymentFail() {
  const [params] = useSearchParams()
  const message = params.get('message')

  return (
    <div className="card narrow center">
      <h1>결제가 취소되었습니다</h1>
      <p className="muted">{message || '결제가 완료되지 않았습니다.'}</p>
      <Link className="btn primary" to="/plans">다시 시도하기</Link>
    </div>
  )
}
