/**
 * The pages the visitor came through, without the training itself. The history of the browser cannot
 * say this: it is empty in a page opened from a link and does not exist in a frame, and after a
 * training it holds the same page twice.
 */
const trail = []
const PASSING = ['/train', '/finish']

/** Called after every change of the page. */
export function visited(path) {
  if (PASSING.includes(path) || path === trail.at(-1)) return
  if (path === trail.at(-2)) trail.pop()
  else trail.push(path)
  if (trail.length > 40) trail.shift()
}

/** One page back, or to `home` when this is the first one. */
export function goBack(router, home) {
  const to = trail.at(-2) ?? home
  return window.history.state?.back === to ? router.back() : router.push(to)
}
/** Leaves a page that stands on top of `to`, without adding `to` once more. */
export const leaveTo = (router, to) =>
  window.history.state?.back === to ? router.back() : router.replace(to)
