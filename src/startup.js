// The homepage is interactive before the avatar and motion data finish loading.
const loader = document.querySelector('#loader')
const world = document.querySelector('#world')
const entryButtons = document.querySelectorAll('.enter, #entry [type="submit"]')
let ready = false
let loadingError

function refresh() {
  const blocked = !ready || world.matches('[data-lost]')
  for (const button of entryButtons) button.disabled = blocked
  loader.hidden = !blocked
}
function failed(message) {
  document.querySelector('#modal').close()
  const retry = document.createElement('button')
  retry.type = 'button'
  retry.textContent = message + ' · Retry'
  retry.onclick = () => location.reload()
  loader.replaceChildren(retry)
  refresh()
}
world.addEventListener('webglcontextlost', (event) => {
  event.preventDefault()
  world.dataset.lost = ''
  failed('Graphics connection lost')
})
world.addEventListener('webglcontextrestored', () => {
  delete world.dataset.lost
  if (loadingError) return failed(loadingError)
  const progress = document.createElement('progress')
  progress.setAttribute('aria-label', 'Loading campus')
  loader.replaceChildren(progress)
  refresh()
})
// A publishing edge may briefly serve HTML before all of its hashed chunks.
// A rejected module is cached by the document, so retry with a fresh document
// once per tab. Never reload a running session or loop on a persistent error.
const chunkRetry = 'campus-module-retry'
let preloadFailed = false
function onPreloadError() {
  preloadFailed = true
}
function retryChunk() {
  if (!preloadFailed || ready || !navigator.onLine) return false
  try {
    if (sessionStorage.getItem(chunkRetry)) return false
    sessionStorage.setItem(chunkRetry, '1')
  } catch {
    return false
  }
  loader.textContent = 'Reconnecting to campus…'
  setTimeout(() => location.reload(), 1500)
  return true
}
async function start() {
  if (
    !world.getContext('webgl2', { antialias: true, powerPreference: 'high-performance', alpha: true })
  ) {
    failed('WebGL 2 is unavailable. Check hardware acceleration')
    return
  }
  window.addEventListener('vite:preloadError', onPreloadError)
  const { charactersReady } = await import('./main.js').finally(() => {
    window.removeEventListener('vite:preloadError', onPreloadError)
  })
  try {
    sessionStorage.removeItem(chunkRetry)
  } catch {
    // Storage is optional.
  }
  await charactersReady
  ready = true
  refresh()
}
const timer = setTimeout(() => {
  if (!ready) failed('Loading is taking longer than expected')
}, 45000)
start()
  .catch((error) => {
    if (retryChunk()) return
    console.error('Campus loading failed', error)
    loadingError = 'Campus loading failed'
    failed(loadingError)
  })
  .finally(() => clearTimeout(timer))
