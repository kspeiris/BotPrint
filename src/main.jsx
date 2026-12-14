import React from 'react';import{createRoot}from'react-dom/client';import App from './App.jsx';import Research from './Research.jsx';import './styles.css';import './form-enhancements.css';
const Root=location.pathname.startsWith('/research')?Research:App;createRoot(document.getElementById('root')).render(<Root/>);
