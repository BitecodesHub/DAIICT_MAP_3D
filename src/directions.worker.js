import { planner, spatialIndex } from './routes.js'
let route
self.onmessage = ({ data }) => {
  if (data.trunks) route = planner(spatialIndex(data.trunks, data.posts))
  else self.postMessage({ id: data.id, path: route(data.from, data.to) })
}
