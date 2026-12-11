interface Turnstile {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      size: 'invisible';
      execution: 'execute';
      retry: 'never';
      callback: (token: string) => void;
      'error-callback': () => void;
      'timeout-callback': () => void;
    }
  ): string;
  execute(widget: string): void;
  remove(widget: string): void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | undefined;

function load() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return (loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject());
    script.onerror = reject;
    document.head.append(script);
  }));
}

export async function feedToken() {
  const sitekey = import.meta.env.PUBLIC_TURNSTILE_SITEKEY;
  if (!sitekey) return;

  let turnstile: Turnstile;
  try {
    turnstile = await load();
  } catch {
    return;
  }

  return new Promise<string | undefined>((resolve) => {
    const container = document.createElement('div');
    document.body.append(container);
    let widget: string | undefined;
    let timeout: ReturnType<typeof setTimeout>;
    let finished = false;
    const done = (token?: string) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      if (widget) turnstile.remove(widget);
      container.remove();
      resolve(token);
    };
    timeout = setTimeout(() => done(), 10_000);
    widget = turnstile.render(container, {
      sitekey,
      action: 'feed',
      size: 'invisible',
      execution: 'execute',
      retry: 'never',
      callback: done,
      'error-callback': () => done(),
      'timeout-callback': () => done()
    });
    turnstile.execute(widget);
  });
}
