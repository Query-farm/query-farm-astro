import { wasmVersion } from '../../haybarn-functions/data/haybarn-release.mjs';

// The site's base bundle loads wasm_eh artifacts for its engine release.
// A threads-only or historical WASM build cannot run in this session.
export function supportsBrowserSession(availability, runtimeVersion = wasmVersion) {
  const engineVersion = runtimeVersion.split('-')[0];
  return availability.some(artifact => artifact.platform === 'wasm_eh' && artifact.version === engineVersion);
}

// Reproduced by real browser LOAD checks: rc11 and rc12 on 2026-11-06 (both
// packages contain the same base WASM binary), 2.0.1-rc3 on 2026-11-29
// (anofox_similarity rechecked after its 2026-11-30 rebuild).
// Scope these to the tested engines and artifact ETag so refreshed builds
// are checked again. anofox_similarity fails during telemetry initialization;
// sitemap fails dynamic linking; stats_duck imports a function with an
// incompatible type.
const failedBuilds = [
  { runtimes: ['2.0.0-rc11', '2.0.0-rc12'], version: '2.0.0', etags: {
    anofox_similarity: 'W/"0e825d8cdb699751390cf954b3a8b3e4"',
    sitemap: 'W/"16d7c81014269657e39142c634ba26be"',
    stats_duck: 'W/"4b40e8283b9b37da911903451f1c7c53"',
  } },
  { runtimes: ['2.0.1-rc3'], version: '2.0.1', etags: {
    anofox_similarity: 'W/"04274467bed98815e3e659198b62e09a"',
    sitemap: 'W/"21a1bb876089ec2b136fca85d1571800"',
    stats_duck: 'W/"2ab983ef5d07108d1382d88453910875"',
  } },
];

export function browserSessionIssue(extension, runtimeVersion = wasmVersion) {
  // The CDN uses a weak validator for compressed responses and a strong one
  // for HEAD, retaining the same content identifier.
  const strong = etag => etag?.replace(/^W\//, '');
  for (const { runtimes, version, etags } of failedBuilds) {
    const etag = etags[extension.name];
    if (!runtimes.includes(runtimeVersion) || !etag) continue;
    if (extension.availability.some(artifact => artifact.version === version && artifact.platform === 'wasm_eh' && strong(artifact.etag) === strong(etag))) {
      return 'This published WASM build cannot load in the current browser session. Use a native Haybarn session for now.';
    }
  }
  return undefined;
}
