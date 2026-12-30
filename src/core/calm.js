/** Runs `fn` when the page has loaded and the phone has a free moment. */
export function whenCalm(fn, delay = 0) {
  const soon = () =>
    setTimeout(
      () =>
        window.requestIdleCallback
          ? window.requestIdleCallback(() => fn(), { timeout: 2500 })
          : setTimeout(fn, 300),
      delay,
    )
  if (document.readyState === 'complete') soon()
  else window.addEventListener('load', soon, { once: true })
}
/** True when the visitor asked to save data or the connection is poor. */
export const saveData = () => {
  const c = navigator.connection
  return Boolean(c?.saveData || /(^|-)2g|3g/.test(c?.effectiveType ?? ''))
}
