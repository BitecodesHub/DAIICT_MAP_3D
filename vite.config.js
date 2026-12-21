import { defineConfig } from 'vite'
import { attachRooms } from './server/rooms.js'

function configure(server) {
  if (server.httpServer) attachRooms(server.httpServer)
}

export default defineConfig({
  plugins: [{ name: 'campus-rooms', configureServer: configure, configurePreviewServer: configure }],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'scene-core', test: /node_modules\/three\/build\/three\.core/ },
            { name: 'renderer', test: /node_modules\/three\/build\/three\.module/ },
            { name: 'models', test: /node_modules\/three\/examples/ },
            { name: 'campus-data', test: /src\/.*\.json/ },
          ],
        },
      },
    },
  },
})
