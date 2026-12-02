/* POST /api/demo-login {role} — one-tap demo sign-in for the class presentation.
   The demo password lives ONLY in Vercel (DEMO_PASSWORD), never in the code; without it the demo is off.
   Demo accounts see sample data only and cannot give anyone a real role (migration 010).
   DEMO_LOGINS=off turns the buttons off. The first tap creates the account. */
const SB_URL = process.env.SUPABASE_URL || "";
const SB_KEY = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || "";
const PW = process.env.DEMO_PASSWORD || "";   // no default: without DEMO_PASSWORD in Vercel, the demo is off
const OFF = process.env.DEMO_LOGINS === "off" || !PW;
const ACCOUNTS = { student: "mouna@aui.ma", returning: "ines.demo@aui.ma", professor: "dr.salma.prof@aui.ma", admin: "it.admin@aui.ma" };

export async function GET() {
  return Response.json({ enabled: !OFF && !!(SB_URL && SB_KEY) });
}

export async function POST(request) {
  if (OFF || !SB_URL || !SB_KEY) return Response.json({ error: "Demo sign-in is turned off." }, { status: 404 });
  const { role } = await request.json().catch(() => ({}));
  const email = ACCOUNTS[role];
  if (!email) return Response.json({ error: "Unknown demo role" }, { status: 400 });

  const h = { apikey: SB_KEY, "Content-Type": "application/json" };
  const body = JSON.stringify({ email, password: PW });
  const signIn = () => fetch(`${SB_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: h, body });

  let r = await signIn();
  if (r.status === 400) {                                  // first use: the account doesn't exist yet
    await fetch(`${SB_URL}/auth/v1/signup`, { method: "POST", headers: h, body });
    r = await signIn();
  }
  if (!r.ok) return Response.json({ error: "Demo sign-in failed. Was this account made with a different password?" }, { status: 502 });
  const s = await r.json();
  return Response.json({ access_token: s.access_token, refresh_token: s.refresh_token });
}
