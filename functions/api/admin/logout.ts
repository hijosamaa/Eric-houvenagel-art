import { clearSessionCookie, json, type CFContext } from './_utils';

export async function onRequestPost({ request }: CFContext): Promise<Response> {
  return json({ ok: true }, { headers: { 'Set-Cookie': clearSessionCookie(request) } });
}
