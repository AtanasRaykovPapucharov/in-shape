import { defineBoot } from '#q-app'

/** Takes the first-paint cover from index.html away as soon as the first page is drawn. */
export default defineBoot(({ router }) => {
  const cover = document.getElementById('boot')
  if (!cover) return
  const away = () => {
    cover.classList.add('off')
    setTimeout(() => cover.remove(), 500)
  }
  router
    .isReady()
    .catch(() => {})
    .then(() => requestAnimationFrame(() => requestAnimationFrame(away)))
})
