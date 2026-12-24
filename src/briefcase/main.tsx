import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './briefcase.css';
import { BriefcasePage } from './BriefcasePage';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BriefcasePage />
  </StrictMode>,
);
