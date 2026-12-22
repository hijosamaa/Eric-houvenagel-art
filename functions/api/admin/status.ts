import { getBranch, isAuthenticated, isConfigured, json, type CFContext } from './_utils';

export async function onRequestGet({ request, env }: CFContext): Promise<Response> {
  const configured = isConfigured(env);
  if (!configured) {
    return json({ configured: false, authenticated: false });
  }
  const authenticated = await isAuthenticated(request, env);
  return json({
    configured: true,
    authenticated,
    branch: authenticated ? getBranch(env) : undefined,
  });
}
