import { createRoot } from 'react-dom/client';
import App from './ui/DeviceGate';
import './styles/main.css';
import './styles/online.css';
createRoot(document.getElementById('root')!).render(<App/>);
