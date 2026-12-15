import { createRoot } from 'react-dom/client';
import PhotographyApp from './photography-app';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('页面入口不存在。');
createRoot(root).render(<PhotographyApp />);
