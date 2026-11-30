// GA4 events for the start of the hosting funnel on connector pages: the
// "Run this hosted" block was seen, and which button was clicked (by worker
// and placement). The rest of the funnel happens in the Console.
// Only on query.farm, only when gtag is loaded (production builds).
type Runtime = { location: { hostname: string }; gtag?: (...args: unknown[]) => void };

export function trackHosted(event: 'hosted_cta_view' | 'hosted_cta_click' | 'hosted_learn_click', params: { worker: string; placement: string }, runtime: Runtime = window): boolean {
  if (!['query.farm', 'www.query.farm'].includes(runtime.location.hostname) || typeof runtime.gtag !== 'function') return false;
  try {
    runtime.gtag('event', event, { ...params, transport_type: 'beacon' });
    return true;
  } catch {
    return false;
  }
}

export function installHostedTracking(root: Document = document): void {
  const blocks = [...root.querySelectorAll<HTMLElement>('[data-hosted-cta]')];
  const params = (el: HTMLElement) => ({ worker: el.dataset.worker ?? '', placement: el.dataset.hostedCta ?? '' });
  for (const el of blocks) {
    el.addEventListener('click', event => {
      const link = (event.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link) return;
      trackHosted(link.href.includes('/console/new') ? 'hosted_cta_click' : 'hosted_learn_click', params(el));
    });
  }
  const main = blocks.find(el => el.dataset.hostedCta === 'main');
  if (main && 'IntersectionObserver' in window) {
    const seen = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { trackHosted('hosted_cta_view', params(main)); seen.disconnect(); }
    }, { threshold: 0.5 });
    seen.observe(main);
  }
}
