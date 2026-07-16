import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {markAppBootstrapStarted} from '@/app/performance/appPerformance';
import App from './App.tsx';
import './index.css';

markAppBootstrapStarted();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
