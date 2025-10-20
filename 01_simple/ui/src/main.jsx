/**
 * Application Entry Point
 *
 * This is where the React application bootstraps and mounts to the DOM.
 *
 * Key Concepts:
 * - ReactDOM.createRoot: Modern React 18 API for rendering
 * - StrictMode: Development tool that helps identify potential problems
 * - Root element: Connects React's virtual DOM to browser's actual DOM
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// Get the root DOM element where React will mount
// This element is defined in public/index.html: <div id="root"></div>
const rootElement = document.getElementById('root');

// Create React root using modern React 18 API
// This replaces the older ReactDOM.render() method
const root = ReactDOM.createRoot(rootElement);

// Render the application
root.render(
  // StrictMode is a development-only tool that:
  // - Identifies components with unsafe lifecycles
  // - Warns about legacy string ref API usage
  // - Warns about deprecated findDOMNode usage
  // - Detects unexpected side effects by double-invoking certain functions
  // - Detects legacy context API
  //
  // Note: In StrictMode, effects run twice in development to help find bugs
  // This is intentional and doesn't happen in production builds
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
