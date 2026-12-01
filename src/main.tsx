import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/archivo'
import './styles.css'
import './styles-plan.css'
import './styles-ai.css'
import './styles-equipment.css'
import './styles-coaches.css'
import './styles-consult.css'
import './styles-checkin.css'
import './styles-profile.css'
import './styles-auth.css'
import './styles-onboarding.css'
import './styles-workout.css'
import './styles-studio.css'
import './styles-studio-schedule.css'
import './styles-studio-notices.css'
import './styles-studio-modals.css'
import './styles-pet.css'
import './styles-monkey.css'
import './styles-pose.css'
import './styles-responsive.css'
import './styles-studio-responsive.css'
import './styles-engagement-responsive.css'
import './styles-studio-mobile-type.css'
import './styles-engagement-mobile-type.css'
import './styles-legibility.css'
import App from './App'
import { AppProvider } from './store'
import { AuthProvider } from './auth'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </AppProvider>
  </React.StrictMode>,
)
