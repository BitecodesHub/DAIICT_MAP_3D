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
async function start() {
  if (
    !world.getContext('webgl2', { antialias: true, powerPreference: 'high-performance', alpha: true })
  ) {
    failed('WebGL 2 is unavailable. Check hardware acceleration')
    return
  }
  const { charactersReady } = await import('./main.js')
  await charactersReady
  ready = true
  refresh()
}
const timer = setTimeout(() => {
  if (!ready) failed('Loading is taking longer than expected')
}, 45000)
start()
  .catch((error) => {
    console.error('Campus loading failed', error)
    loadingError = 'Campus loading failed'
    failed(loadingError)
  })
  .finally(() => clearTimeout(timer))
