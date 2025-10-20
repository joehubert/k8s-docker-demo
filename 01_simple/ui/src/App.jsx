/**
 * App Component (Main Application)
 *
 * This is the root component that orchestrates the entire UI.
 * It manages application state, handles API interactions, and composes child components.
 *
 * React Concepts Demonstrated:
 * - Component Composition: Building UI from smaller, reusable components
 * - State Management: Using useState for application data
 * - Side Effects: Using useEffect for data fetching on mount
 * - Async Operations: Handling loading states and errors
 * - Props Drilling: Passing data and callbacks to child components
 *
 * Architecture Pattern: Container/Presentational Components
 * - App.jsx is the "Container": Manages state and business logic
 * - ItemForm and ItemList are "Presentational": Just display UI based on props
 * This separation makes components easier to test and reuse
 */

import { useState, useEffect } from 'react';
import ItemForm from './components/ItemForm';
import ItemList from './components/ItemList';
import * as api from './api';
import './App.css';

export default function App() {
  /**
   * State Management with useState Hook
   *
   * useState returns [currentValue, setterFunction]
   * When setter is called, React re-renders component with new value
   *
   * Why multiple state variables instead of one object:
   * - Each state variable has a specific purpose
   * - Can update independently without affecting others
   * - More readable and easier to reason about
   */

  // Array of items fetched from API
  const [items, setItems] = useState([]);

  // Loading state for initial fetch
  const [isLoading, setIsLoading] = useState(true);

  // Error message if API calls fail
  const [error, setError] = useState(null);

  // Loading state for create/delete operations
  const [isOperating, setIsOperating] = useState(false);

  /**
   * useEffect Hook for Side Effects
   *
   * Side effects are operations that affect things outside the component:
   * - API calls
   * - Timers
   * - Subscriptions
   * - Direct DOM manipulation
   *
   * Syntax: useEffect(effectFunction, dependencyArray)
   * - Effect runs after component renders
   * - Dependency array controls when effect re-runs
   * - Empty array [] = run only once on mount
   *
   * Why fetch in useEffect and not in render:
   * - Render functions should be pure (no side effects)
   * - Need to run after component mounts (DOM is ready)
   * - Prevents infinite loops (setting state triggers re-render)
   */
  useEffect(() => {
    // Fetch items when component first mounts
    loadItems();
  }, []); // Empty array = run once on mount

  /**
   * Loads all items from the API
   * Used on initial mount and to refresh after create/delete
   */
  const loadItems = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const data = await api.fetchItems();
      setItems(data);
    } catch (err) {
      console.error('Failed to load items:', err);
      setError('Failed to load items. Please check if the API server is running.');
    } finally {
      // finally block runs whether try succeeds or catch executes
      setIsLoading(false);
    }
  };

  /**
   * Creates a new item via API
   * Called when user submits the form in ItemForm
   *
   * @param {string} text - Content of the item to create
   */
  const handleItemCreated = async (text) => {
    try {
      setIsOperating(true);
      setError(null);

      // Create item via API
      await api.createItem(text);

      // Refresh item list to include new item
      // Alternative approach: Optimistic update (add to local state immediately)
      // We use refresh for simplicity and to ensure consistency with server
      await loadItems();
    } catch (err) {
      console.error('Failed to create item:', err);
      setError(`Failed to create item: ${err.message}`);
    } finally {
      setIsOperating(false);
    }
  };

  /**
   * Deletes an item via API
   * Called when user clicks delete button in ItemList
   *
   * @param {string} id - UUID of item to delete
   */
  const handleItemDeleted = async (id) => {
    try {
      setIsOperating(true);
      setError(null);

      // Delete item via API
      await api.deleteItem(id);

      // Optimistic update: Remove from local state immediately
      // This provides instant feedback to user (better UX than waiting for refresh)
      // If delete fails, error handler will show message and user can retry
      setItems((prevItems) => prevItems.filter((item) => item.id !== id));
    } catch (err) {
      console.error('Failed to delete item:', err);
      setError(`Failed to delete item: ${err.message}`);

      // Refresh to restore correct state since optimistic update was wrong
      await loadItems();
    } finally {
      setIsOperating(false);
    }
  };

  /**
   * Component Rendering
   *
   * JSX (JavaScript XML) looks like HTML but compiles to JavaScript
   * - className instead of class (class is reserved keyword in JS)
   * - camelCase for attributes (onClick, not onclick)
   * - Self-closing tags must have / (like <img /> not <img>)
   * - Can embed JavaScript expressions with {curly braces}
   */
  return (
    <div className="app">
      {/* Header */}
      <header className="app-header">
        <h1>Kubernetes + Docker Demo</h1>
        <p>Full-stack application demonstrating containerization and orchestration</p>
      </header>

      {/* Global error message (appears above both columns) */}
      {error && (
        <div className="global-error">
          {error}
          <button onClick={loadItems} className="retry-button">
            Retry
          </button>
        </div>
      )}

      {/* Main content: Two-column layout */}
      <main className="app-main">
        {/* Left column: Form to create items */}
        <div className="column left-column">
          <ItemForm onItemCreated={handleItemCreated} isLoading={isOperating} />
        </div>

        {/* Right column: List of items */}
        <div className="column right-column">
          <ItemList
            items={items}
            onItemDeleted={handleItemDeleted}
            isLoading={isLoading}
            error={null} // Don't show errors in list, using global error instead
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="app-footer">
        <p>
          Backend: Node.js + PostgreSQL + Redis | Frontend: React + Vite
        </p>
      </footer>
    </div>
  );
}
