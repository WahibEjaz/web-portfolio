// The projects at the top of the page, shown in a frame that can be made narrower.
// The pictures are captures of the real sites at these widths, so the layout changes the way it does on a real screen.

const WIDE = 1120
const NARROW = 390
const CAPTURES = [390, 480, 600, 768, 960, 1120]

const bench = document.querySelector('[data-bench]')
const find = name => bench.querySelector(`[data-${name}]`)
const stage = find('stage'), frame = find('frame'), screen = find('screen'), grip = find('grip')
const shot = find('shot'), clip = find('clip'), pause = find('pause'), address = find('address'), readout = find('width')
const stops = [...bench.querySelectorAll('[data-stop]')]
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const small = matchMedia('(max-width: 760px)') // on a phone there is no room to drag, so the three buttons change the picture

let project = 'beans'
let title = '3 Beans'
let width = WIDE
let moving = 0 // the animation that is running
let stopped = calm.matches // the visitor paused the clips
let touched = false // the visitor used the frame

const picture = (name, at) => `/images/${name}-${at}.webp`
const nearest = at => CAPTURES.reduce((best, next) => (Math.abs(next - at) < Math.abs(best - at) ? next : best))
const load = name => Promise.all(CAPTURES.map(at => { const image = new Image(); image.src = picture(name, at); return image.decode().catch(() => {}) }))

/* ---------- The size of the frame ---------- */

function resize(to) {
  width = Math.round(Math.min(WIDE, Math.max(NARROW, to)))
  const gutter = parseFloat(getComputedStyle(frame).paddingRight)
  const full = stage.clientWidth - gutter
  screen.style.aspectRatio = 'auto'
  if (small.matches) {
    const [part, shape] = width < 520 ? [.68, 1.86] : width < 900 ? [.92, .97] : [1, 700 / WIDE]
    frame.style.width = `${full * part}px`
    screen.style.height = `${full * part * shape}px`
  } else {
    frame.style.width = `${full * width / WIDE + gutter}px`
    screen.style.height = `${full * 700 / WIDE}px`
  }

  const src = picture(project, nearest(width))
  if (!shot.src.endsWith(src)) shot.src = src
  grip.setAttribute('aria-valuenow', width)
  grip.setAttribute('aria-valuetext', `${width} pixels`)
  readout.textContent = `${width} pixels wide`
  const stop = width < 520 ? 390 : width < 900 ? 768 : 1120
  stops.forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.stop) === stop))
  film()
}

function glide(to, time = 700) {
  cancelAnimationFrame(moving)
  if (calm.matches || small.matches) { resize(to); return Promise.resolve() }
  const from = width
  const start = performance.now()
  return new Promise(done => {
    const step = now => {
      const t = Math.min(1, (now - start) / time)
      resize(from + (to - from) * (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2))
      if (t < 1) moving = requestAnimationFrame(step); else done()
    }
    moving = requestAnimationFrame(step)
  })
}

const take = () => { touched = true; cancelAnimationFrame(moving) }

grip.addEventListener('pointerdown', event => {
  take()
  grip.setPointerCapture(event.pointerId)
  const full = stage.clientWidth - parseFloat(getComputedStyle(frame).paddingRight)
  const begin = event.clientX
  const from = width
  const move = next => resize(from + (next.clientX - begin) * WIDE / full)
  grip.addEventListener('pointermove', move)
  grip.addEventListener('lostpointercapture', () => grip.removeEventListener('pointermove', move), { once: true })
})
grip.addEventListener('keydown', event => {
  const to = { ArrowLeft: width - 40, ArrowDown: width - 40, ArrowRight: width + 40, ArrowUp: width + 40, Home: NARROW, End: WIDE, PageDown: width - 200, PageUp: width + 200 }[event.key]
  if (to === undefined) return
  event.preventDefault()
  take()
  resize(to)
})
stops.forEach(button => button.addEventListener('click', () => { take(); glide(Number(button.dataset.stop)) }))
new ResizeObserver(() => resize(width)).observe(stage)

/* ---------- The clip, at laptop size only ---------- */

let seen = false
function film() {
  const on = width === WIDE && !calm.matches
  pause.hidden = !on
  if (!on || !seen) {
    clip.pause()
    if (!on && !clip.hidden) { clip.hidden = true; clip.currentTime = 0 } // back at laptop size it starts from the first picture
    return
  }
  const src = `/video/${project}.mp4`
  if (!clip.src.endsWith(src)) { clip.hidden = true; clip.src = src }
  if (stopped) clip.pause(); else clip.play().catch(() => {})
}
clip.addEventListener('playing', () => { if (width === WIDE) clip.hidden = false })
pause.addEventListener('click', () => {
  stopped = !stopped
  pause.classList.toggle('stopped', stopped)
  pause.setAttribute('aria-label', stopped ? 'Play the clip' : 'Pause the clip')
  film()
})

/* ---------- Choosing a project ---------- */

const list = find('list')
list.addEventListener('toggle', event => {
  const chosen = event.target
  if (!chosen.open || chosen.dataset.project === project) return
  project = chosen.dataset.project
  title = chosen.querySelector('b').textContent
  address.textContent = chosen.dataset.site
  shot.alt = `The ${title} website`
  touched = true
  load(project)
  resize(width)
}, true)

/* ---------- Show once that the frame can be resized ---------- */

new IntersectionObserver(async ([entry], observer) => {
  seen = entry.isIntersecting
  film()
  if (!seen || observer.shown || calm.matches || small.matches) return
  observer.shown = true
  await load(project)
  await new Promise(done => setTimeout(done, 700))
  if (!touched) await glide(NARROW, 1500)
  await new Promise(done => setTimeout(done, 500))
  if (!touched) glide(WIDE, 1300)
}, { threshold: .4 }).observe(stage)
