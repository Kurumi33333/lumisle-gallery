import { defineConfig } from 'vite'

// Split rarely-changing vendors from app code so a redeploy only invalidates
// the small app chunk, and the browser can fetch them in parallel.
export default defineConfig({
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (/node_modules\/(three|three-stdlib|postprocessing|maath)\//.test(id)) return 'three'
          if (/node_modules\/(@react-three|@use-gesture|zustand|suspend-react|its-fine)\//.test(id)) return 'r3f'
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          if (/node_modules\/gsap\//.test(id)) return 'gsap'
          return undefined
        },
      },
    },
  },
})
