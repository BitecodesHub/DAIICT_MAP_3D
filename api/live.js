import { createServer } from 'node:http'
import { attachRooms } from '../server/rooms.js'

// Vercel Fluid Compute owns the listener and upgrades this endpoint.
// Keep the same protocol and room validation as the standalone Node server.
const server = createServer((_req, res) => {
  res.writeHead(426, { Upgrade: 'websocket', 'Cache-Control': 'no-store' })
  res.end('WebSocket connection required')
})
attachRooms(server, { endpoint: true })
export default server
