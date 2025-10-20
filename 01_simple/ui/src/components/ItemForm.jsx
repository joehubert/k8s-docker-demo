/**
 * ItemForm Component
 *
 * This component renders the left column: text input and submit button.
 * Handles user input and triggers item creation via API.
 *
 * React Concepts Demonstrated:
 * - Controlled Components: Input value is controlled by React state
 * - Event Handling: onChange and onSubmit events
 * - Form Validation: Basic client-side validation before API call
 * - State Management: useState hook for managing input value
 */

import { useState } from 'react';

/**
 * @param {Object} props
 * @param {Function} props.onItemCreated - Callback fired after successful item creation
 * @param {boolean} props.isLoading - Whether an API operation is in progress
 */
export default function ItemForm({ onItemCreated, isLoading }) {
  // State to track the input field value
  // useState returns [currentValue, setterFunction]
  // Why controlled component: React always knows the current input value,
  // making it easy to validate, clear, or transform the data
  const [text, setText] = useState('');

  // State to track local validation errors
  const [error, setError] = useState('');

  /**
   * Handles input change events
   * Updates state as user types
   *
   * @param {Event} e - Input change event
   */
  const handleChange = (e) => {
    const value = e.target.value;
    setText(value);

    // Clear error when user starts typing
    if (error) {
      setError('');
    }
  };

  /**
   * Handles form submission
   * Validates input and calls parent callback
   *
   * @param {Event} e - Form submit event
   */
  const handleSubmit = (e) => {
    // Prevent default form submission (which would reload the page)
    e.preventDefault();

    // Validation
    const trimmedText = text.trim();

    if (trimmedText.length === 0) {
      setError('Please enter some text');
      return;
    }

    if (trimmedText.length > 500) {
      setError('Text cannot exceed 500 characters');
      return;
    }

    // Clear error and call parent callback
    setError('');
    // Parent (App.jsx) will handle the actual API call
    onItemCreated(trimmedText);

    // Clear input field after successful submission
    // Note: We clear immediately for better UX, even though API call is async
    // If API fails, parent will show error message
    setText('');
  };

  return (
    <div className="item-form">
      <h2>Add New Item</h2>

      {/* HTML form element with onSubmit handler */}
      <form onSubmit={handleSubmit}>
        {/* Controlled input: value comes from state, onChange updates state */}
        <textarea
          value={text}
          onChange={handleChange}
          placeholder="Enter item text..."
          disabled={isLoading}
          rows={4}
          className="item-input"
          // Optional: Auto-focus on mount for better UX
          autoFocus
        />

        {/* Character counter - helps user stay within limit */}
        <div className="character-count">
          {text.length} / 500 characters
        </div>

        {/* Display validation error if present */}
        {error && <div className="error-message">{error}</div>}

        {/* Submit button - disabled while loading to prevent duplicate submissions */}
        <button type="submit" disabled={isLoading || text.trim().length === 0}>
          {isLoading ? 'Adding...' : 'Add Item'}
        </button>
      </form>
    </div>
  );
}
