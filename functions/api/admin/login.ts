import {
  createSessionCookie,
  getBranch,
  isConfigured,
  json,
  timingSafeEqual,
  type CFContext,
} from './_utils';

export async function onRequestPost({ request, env }: CFContext): Promise<Response> {
  if (!isConfigured(env)) {
    return json(
      { error: 'La publication automatique n’est pas encore configurée sur cet hébergement.' },
      { status: 503 },
    );
  }
  let body: { password?: string } = {};
  try {
    body = (await request.json()) as { password?: string };
  } catch {
    return json({ error: 'Requête invalide.' }, { status: 400 });
  }
  const password = String(body.password ?? '');
  if (!timingSafeEqual(password, env.ADMIN_PASSWORD!.trim())) {
    return json({ error: 'Mot de passe incorrect. Vérifiez votre saisie et réessayez.' }, { status: 401 });
  }

  const cookie = await createSessionCookie(env, request);
  return json(
    { ok: true, authenticated: true, branch: getBranch(env) },
    { headers: { 'Set-Cookie': cookie } },
  );
}
