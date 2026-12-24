import '@fontsource-variable/inter'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

// The colours take 250ms to fade when the phone turns dark or light.
let fading: number | undefined
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  const { classList } = document.documentElement
  classList.add('changing-colours')
  clearTimeout(fading)
  fading = window.setTimeout(() => classList.remove('changing-colours'), 400)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
