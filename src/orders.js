// A visit can have one simulated order. No payment or external service.
export function ticket(clock = () => performance.now()) {
  let order
  const state = () =>
    !order ? 'empty' : order.collected ? 'carrying' : clock() >= order.ready ? 'ready' : 'preparing'
  return {
    get current() {
      return order
    },
    state,
    place(shop, item) {
      if (order || !shop.menu.includes(item)) return false
      const drink = /coffee|chai|tea|milk|juice/i.test(item)
      order = { shop, item, drink, ready: clock() + (drink ? 3500 : 6500) }
      return true
    },
    collect(shop) {
      if (state() !== 'ready' || order.shop !== shop) return false
      order.collected = true
      return true
    },
    clear() {
      order = null
    },
  }
}
