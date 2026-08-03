import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Prevent unhandled rejection noise from dev websocket disconnections
window.addEventListener('unhandledrejection', (event) => {
  if (event.reason && (
    String(event.reason).includes('WebSocket closed') || 
    String(event.reason).includes('failed to connect to websocket')
  )) {
    event.preventDefault();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

