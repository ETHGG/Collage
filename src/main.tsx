import { render } from 'preact';
import '@fontsource/inter/latin-600.css';
import '@fontsource/fraunces/latin-500.css';
import '@fontsource/caveat/latin-600.css';
import '@fontsource/bebas-neue/latin-400.css';
import './ui/styles.css';
import { App } from './ui/App.tsx';
import { registerServiceWorker } from './pwa/register.ts';

// iOS ignoriert user-scalable=no; Zoom der Oberfläche trotzdem verhindern
document.addEventListener('gesturestart', (e) => e.preventDefault());

render(<App />, document.getElementById('app')!);
void registerServiceWorker();
