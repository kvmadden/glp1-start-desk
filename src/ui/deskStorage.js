// The protected host installs a nonconfigurable, seat-scoped Storage view before
// the app starts. Its original keys remain valid across a product upgrade.
export function hasSeatStorage(host) {
  const descriptor = host && Object.getOwnPropertyDescriptor(host, 'sessionStorage');
  return Boolean(descriptor && descriptor.configurable === false &&
    descriptor.value && Object.getPrototypeOf(descriptor.value) === null);
}

export function deskStorageKey(base, pathname = window.location.pathname, seatScoped = hasSeatStorage(globalThis.window)) {
  const mount = pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '');
  return mount && !seatScoped ? base + ':' + mount : base;
}
