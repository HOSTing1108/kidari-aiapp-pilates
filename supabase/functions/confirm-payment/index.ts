// 토스페이먼츠 결제 승인 (서버에서만 실행됩니다)
// - 시크릿 키는 이 함수 안에서만 쓰이며 브라우저로 나가지 않습니다.
// - 결제 금액은 DB에 저장해 둔 주문 금액과 반드시 대조합니다.
//
// 필요한 시크릿: TOSS_SECRET_KEY  (Supabase 대시보드 > Edge Functions > Secrets)
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 는 Supabase 가 자동으로 넣어줍니다.

import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "허용되지 않은 요청입니다." }, 405);

  try {
    const secretKey = Deno.env.get("TOSS_SECRET_KEY");
    if (!secretKey) return json({ error: "서버에 TOSS_SECRET_KEY 가 설정되지 않았습니다." }, 500);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    // 1) 로그인한 사용자 확인
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: userData, error: userError } = await admin.auth.getUser(token);
    const user = userData?.user;
    if (userError || !user) return json({ error: "로그인이 필요합니다." }, 401);

    // 2) 입력값 확인
    const body = await req.json().catch(() => null);
    const paymentKey = body?.paymentKey;
    const orderId = body?.orderId;
    const amount = Number(body?.amount);
    if (typeof paymentKey !== "string" || typeof orderId !== "string" || !Number.isFinite(amount)) {
      return json({ error: "잘못된 요청입니다." }, 400);
    }

    // 3) 우리 DB의 주문과 대조 (본인 주문인지, 금액이 같은지)
    const { data: pay, error: payError } = await admin
      .from("payments").select("*").eq("order_id", orderId).maybeSingle();
    if (payError) throw payError;
    if (!pay || pay.user_id !== user.id) return json({ error: "주문을 찾을 수 없습니다." }, 404);
    if (pay.status === "paid") return json({ ok: true, alreadyPaid: true });
    if (pay.status !== "pending") return json({ error: "이미 실패 처리된 주문입니다. 다시 결제해 주세요." }, 400);
    if (pay.amount !== amount) return json({ error: "결제 금액이 주문 금액과 다릅니다." }, 400);

    // 4) 토스페이먼츠에 승인 요청
    const tossAuth = "Basic " + btoa(secretKey + ":");
    const res = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      headers: { Authorization: tossAuth, "Content-Type": "application/json" },
      body: JSON.stringify({ paymentKey, orderId, amount: pay.amount }),
    });
    let toss = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (toss?.code === "ALREADY_PROCESSED_PAYMENT") {
        // 이미 승인된 결제(중복 요청)라면 결제 상태를 직접 조회해서 확인
        const check = await fetch(
          "https://api.tosspayments.com/v1/payments/" + encodeURIComponent(paymentKey),
          { headers: { Authorization: tossAuth } },
        );
        toss = await check.json().catch(() => ({}));
        if (!check.ok) return json({ error: "결제 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요." }, 502);
      } else {
        // 토스가 명확히 거절한 경우에만 실패로 기록 (4xx). 일시 장애(5xx)는 다시 시도할 수 있게 둡니다.
        if (res.status >= 400 && res.status < 500) {
          await admin.from("payments").update({ status: "failed" })
            .eq("id", pay.id).eq("status", "pending");
        }
        return json({ error: toss?.message ?? "결제 승인에 실패했습니다.", code: toss?.code }, 400);
      }
    }

    // 5) 승인 결과 재확인
    if (toss?.status !== "DONE" || toss?.orderId !== orderId || toss?.totalAmount !== pay.amount) {
      console.error("결제 검증 불일치", { orderId, status: toss?.status, totalAmount: toss?.totalAmount });
      return json({ error: "결제 검증에 실패했습니다. 스튜디오로 문의해 주세요." }, 400);
    }

    // 6) 결제 완료 기록 + 수강권 지급 (한 번만 지급되도록 DB 함수에서 처리)
    const { error: doneError } = await admin.rpc("complete_payment", {
      p_order_id: orderId,
      p_payment_key: paymentKey,
    });
    if (doneError) {
      console.error("수강권 지급 실패", orderId, doneError);
      return json({
        error: "결제는 승인되었지만 수강권 지급 중 오류가 났습니다. 이 화면을 새로고침하거나 스튜디오로 문의해 주세요.",
      }, 500);
    }

    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: "서버 오류가 발생했습니다." }, 500);
  }
});
