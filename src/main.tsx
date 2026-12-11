import { createRoot } from 'react-dom/client';
import { setupIonicReact } from '@ionic/react';
import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/fraunces/900.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource/amiri/700.css';
import App from './App.tsx';
import './index.css';

// Initialize Ionic Framework with Material Design mode for Android & responsive web consistency
setupIonicReact({
  mode: 'md',
  animated: true,
});

createRoot(document.getElementById('root')!).render(<App />);
