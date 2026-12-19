import { render } from 'preact';
import '@fontsource/inter/latin-600.css';
import '@fontsource/fraunces/latin-500.css';
import '@fontsource/caveat/latin-600.css';
import '@fontsource/bebas-neue/latin-400.css';
import './ui/styles.css';
import { App } from './ui/App.tsx';
import { registerServiceWorker } from './pwa/register.ts';
import { isAndroid } from './platform.ts';

// iOS ignoriert user-scalable=no; Zoom der Oberfläche trotzdem verhindern
document.addEventListener('gesturestart', (e) => e.preventDefault());

// Android: Tastatur soll die Oberfläche verkleinern statt sie zu verdecken. Safari meldet die Angabe als Fehler.
if (isAndroid) document.querySelector('meta[name="viewport"]')!.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover, interactive-widget=resizes-content');

render(<App />, document.getElementById('app')!);
void registerServiceWorker();
