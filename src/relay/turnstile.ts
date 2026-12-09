const siteverify = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verified(request: Request, token: string, secret: string) {
  const response = await fetch(siteverify, {
    method: 'POST',
    body: new URLSearchParams({
      secret,
      response: token,
      remoteip: request.headers.get('CF-Connecting-IP') ?? ''
    })
  }).catch(() => undefined);
  if (!response?.ok) return false;
  const result = (await response.json()) as {
    success?: boolean;
    hostname?: string;
    action?: string;
  };
  return (
    result.success === true &&
    result.hostname === new URL(request.url).hostname &&
    result.action === 'feed'
  );
}
