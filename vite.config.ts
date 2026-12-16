import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_')

  return {
    // Relative assets work in the Capacitor WebView; Pages supplies its project path.
    base: env.VITE_BASE_PATH || './',
  }
})
