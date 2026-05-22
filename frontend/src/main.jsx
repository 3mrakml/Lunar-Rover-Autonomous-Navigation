import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { SimulationProvider } from './context/SimulationContext'
import MenuPage from './pages/MenuPage'
import App from './App'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <SimulationProvider>
        <Routes>
          <Route path="/" element={<MenuPage />} />
          <Route path="/simulation" element={<App />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SimulationProvider>
    </HashRouter>
  </React.StrictMode>
)
