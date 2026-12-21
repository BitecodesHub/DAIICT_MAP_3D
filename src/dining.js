import { ticket } from './orders.js'
import { at, courtDestinations } from './food.js'
import * as T from 'three'

function service(scene) {
  const tray = new T.Group(),
    cup = new T.Group(),
    plate = new T.Group()
  tray.add(cup, plate)
  scene.add(tray)
  tray.visible = false
  function layer(parent, r, b, h, y, color, x = 0, z = 0) {
    const m = new T.Mesh(
      new T.CylinderGeometry(r, b, h, 24),
      new T.MeshStandardMaterial({ color, roughness: 0.57 }),
    )
    m.position.set(x, y + h / 2, z)
    m.receiveShadow = true
    parent.add(m)
  }
  layer(cup, 0.048, 0.034, 0.119, 0, 0xf6f1e1)
  layer(cup, 0.046, 0.046, 0.004, 0.117, 0x7c4327)
  layer(cup, 0.046, 0.041, 0.038, 0.045, 0x145675)
  layer(plate, 0.156, 0.133, 0.021, 0, 0xb7c5c9)
  layer(plate, 0.141, 0.14, 0.004, 0.021, 0xe6ebe7)
  for (let i = 0; i < 3; i++)
    layer(plate, 0.048, 0.052, 0.023, 0.026 + i * 0.011, 0xe7b35e, -0.046, i * 0.042 - 0.04)
  layer(plate, 0.056, 0.047, 0.044, 0.024, 0xa6acae, 0.063)
  layer(plate, 0.052, 0.049, 0.004, 0.067, 0xac572c, 0.063)
  return (seat, order) => {
    tray.visible = !!seat && !!order
    if (!tray.visible) return
    const [x, z] = at(seat, 0, -0.605)
    tray.position.set(x, 0.818, z)
    tray.rotation.y = seat.yaw
    cup.visible = order.drink
    plate.visible = !order.drink
  }
}

export function dining(scene, modal, walk) {
  const meal = ticket()
  const serve = service(scene)
  const button = document.querySelector('#meal')
  const text = button.querySelector('span')
  let seated, pendingMenu
  // The preparation timer continues while the visitor is at the counter.
  modal.addEventListener('close', () => {
    pendingMenu = null
  })
  function clear() {
    pendingMenu = null
    meal.clear()
    button.hidden = true
    serve()
  }
  function menu(shop, page, bye) {
    pendingMenu = null
    const current = meal.current
    if (!current)
      return page('What would you like? Choose a sample item to order in the simulation.', [
        ...shop.menu.map((item) => [
          item,
          () => {
            meal.place(shop, item)
            bye()
          },
        ]),
        ['Maybe later', bye],
      ])
    if (current.collected)
      return page(
        'You’re carrying ' + current.item + '. Face an empty bench or hut seat and choose Sit down.',
        [
          ['Walk to the huts', () => walk(courtDestinations[0])],
          [
            'Discard item',
            () => {
              clear()
              bye()
            },
          ],
          ['Back', bye],
        ],
      )
    const ready = meal.state() === 'ready'
    if (!ready) pendingMenu = { shop, page, bye, current }
    const choices = []
    if (current.shop !== shop) choices.push(['Walk to ' + current.shop.name, () => walk(current.shop)])
    else if (ready)
      choices.push([
        'Collect ' + current.item,
        () => {
          meal.collect(shop)
          bye()
        },
      ])
    page(
      current.item +
        ' · ' +
        current.shop.name +
        (ready ? ' is ready for pickup.' : ' is preparing your order.'),
      [
        ...choices,
        [
          'Cancel order',
          () => {
            clear()
            bye()
          },
        ],
        ['Back', bye],
      ],
    )
  }
  button.onclick = () => {
    if (modal.open || !meal.current) return
    if (meal.current.collected && seated) return clear()
    walk(meal.current.collected ? courtDestinations[0] : meal.current.shop)
  }
  function update(seat, indoor) {
    seated = seat && !indoor && !seat.bench ? seat : null
    const order = meal.current
    button.hidden = !order
    serve(seated, order?.collected ? order : null)
    if (!order) return
    if (pendingMenu && modal.open && order === pendingMenu.current && meal.state() === 'ready') {
      const { shop, page, bye } = pendingMenu
      menu(shop, page, bye)
    }
    const title = order.collected
      ? seated
        ? (order.drink ? 'Drink ' : 'Eat ') + order.item
        : order.item + ' · Find a seat'
      : meal.state() === 'ready'
        ? 'Pick up at ' + order.shop.name
        : order.shop.name + ' · ' + Math.ceil((order.ready - performance.now()) / 1000) + ' s'
    if (title !== text.textContent) text.textContent = title
  }
  return { menu, update, clear, meal }
}
