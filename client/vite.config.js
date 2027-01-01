import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('/node_modules/three/')) return 'three';
          if (
            norm.includes('/node_modules/socket.io-client/') ||
            norm.includes('/node_modules/engine.io-client/') ||
            norm.includes('/node_modules/socket.io-parser/') ||
            norm.includes('/node_modules/engine.io-parser/')
          ) {
            return 'socket';
          }
          if (norm.includes('/node_modules/peerjs/')) return 'peer';
          if (
            norm.includes('/node_modules/react/') ||
            norm.includes('/node_modules/react-dom/') ||
            norm.includes('/node_modules/scheduler/') ||
            norm.includes('/node_modules/lucide-react/')
          ) {
            return 'vendor';
          }
          if (
            norm.includes('/src/game/ViceCityWorld') ||
            norm.includes('/src/game/CityLandmarks') ||
            norm.includes('/src/game/ProceduralTextures') ||
            norm.includes('/src/game/VehicleMesh') ||
            norm.includes('/src/game/CharacterMesh') ||
            norm.includes('/src/game/PoliceMesh')
          ) {
            return 'world'; // one chunk: they share modules, and two chunks that need each other may start in the wrong order
          }
          return undefined;
        },
      },
    },
  },
});
