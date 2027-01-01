import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ProveedorTienda } from './state/tienda';
import './styles/global.css';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <ProveedorTienda>
      <App />
    </ProveedorTienda>
  </StrictMode>,
);
