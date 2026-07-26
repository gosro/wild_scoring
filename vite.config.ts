import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base должен совпадать с именем репозитория на GitHub Pages.
// Если репозиторий назван <username>.github.io — поставить '/'.
// Переопределяется переменной VITE_BASE при сборке.
const base = process.env.VITE_BASE ?? '/wb-scoring/'

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
})
