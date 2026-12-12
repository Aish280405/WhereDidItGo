import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import AppToaster from './components/AppToaster.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { LibraryProvider } from './context/LibraryContext.jsx'
import { ResourceEditorProvider } from './context/ResourceEditorContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <LibraryProvider>
          <ResourceEditorProvider>
            <App />
          </ResourceEditorProvider>
        </LibraryProvider>
        <AppToaster />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
