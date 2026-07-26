import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import App from './App'

const root = document.getElementById('root')
if (root === null) {
  throw new Error('Не найден корневой элемент #root')
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
