import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import Lock from './components/Lock';
import logo from './assets/logo.png';
import './styles.css';

const icon = document.createElement('link');
icon.rel = 'icon';
icon.href = logo;
document.head.appendChild(icon);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Lock><App /></Lock>
  </StrictMode>,
);
