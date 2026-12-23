import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { watchTheme } from './stores/settings';
import './styles/index.css';

watchTheme();
const root = document.getElementById('root');
if (!root) throw new Error('Falta #root');
createRoot(root).render(<StrictMode><App /></StrictMode>);
