/** Website guidance and machine exports share the supported Orchard runtime. */
export const ORCHARD_RUNTIME = { engineVersion: '2.0.1', protocolVersion: '3.4' } as const;
export const isOrchardProtocol = (value: unknown) => typeof value === 'string' &&
  (value === ORCHARD_RUNTIME.protocolVersion || (value.startsWith(`${ORCHARD_RUNTIME.protocolVersion}.`) && /^\d+$/.test(value.slice(ORCHARD_RUNTIME.protocolVersion.length + 1))));
