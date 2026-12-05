import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
{
  const start = (data) => {
    const el = document.getElementById('root');
    createRoot(el).render(<App initial={data && data.phase ? data : null} />);
  };
  if (window.claude?.hot?.ready) window.claude.hot.ready(start);
  else start(window.claude?.hot?.data ?? {});
}
