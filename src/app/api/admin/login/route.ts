import { NextRequest, NextResponse } from 'next/server';
import { clientIp, isLoginLimited, recordLoginFail, clearLoginFails, LOGIN_LIMIT_MESSAGE } from '@/lib/login-rate-limit';

async function limitedPOST(req: NextRequest) {
  const { password } = await req.json();

  if (password === process.env.ADMIN_PASSWORD) {
    const res = NextResponse.json({ success: true });
    res.cookies.set('admin_token', process.env.ADMIN_PASSWORD!, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    });
    return res;
  }

  return NextResponse.json({ success: false, error: '비밀번호가 올바르지 않습니다.' }, { status: 401 });
}

// 로그인 실패 횟수 제한 (방문자 IP 기준). 원래 처리 로직은 그대로 둔다.
export async function POST(request: Request, ...rest: any[]) {
  const ip = clientIp(request);
  if (isLoginLimited(ip)) {
    return new Response(JSON.stringify({ error: LOGIN_LIMIT_MESSAGE }), {
      status: 429,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const res: Response = await (limitedPOST as any)(request, ...rest);
  if (res.status === 401) recordLoginFail(ip);
  else if (res.ok) clearLoginFails(ip);
  return res;
}
