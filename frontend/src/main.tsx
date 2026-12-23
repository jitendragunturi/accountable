import { createRoot } from 'react-dom/client'
import { App } from './App'
import './theme.css'

// No StrictMode: the app is used through the dev server, where it draws everything twice
// and makes a full board noticeably slower to settle after a drop
createRoot(document.getElementById('root')!).render(
  <App />,
)
