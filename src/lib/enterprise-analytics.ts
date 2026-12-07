/** Resource requests are engagement, not leads. No submitted text enters analytics. */
const resources = ['overview', 'presentation', 'technical-brief', 'implementation-brief'];
type Runtime = { location: { hostname: string }; gtag?: (...args: unknown[]) => void };
export function trackEnterpriseResource(resource: unknown, runtime: Runtime = window as unknown as Runtime): boolean {
  if (typeof resource !== 'string' || !resources.includes(resource)
    || !['query.farm', 'www.query.farm'].includes(runtime.location.hostname) || !runtime.gtag) return false;
  try {
    runtime.gtag('event', 'enterprise_resource_download', { resource_id: resource, transport_type: 'beacon' });
    return true;
  } catch { return false; }
}
