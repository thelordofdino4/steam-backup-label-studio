import { loadFrontendApplication } from './diagnostics/frontendStartupDiagnostics.ts'
import './styles/frontend-startup-failure.css'

// Keep this shell independent from React, native ports and application styles.
// The reporter must still run if the application module graph cannot load.
void loadFrontendApplication(document, () => import('./main.tsx'))
