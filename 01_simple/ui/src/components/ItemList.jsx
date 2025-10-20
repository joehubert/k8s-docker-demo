/**
 * ItemList Component
 *
 * This component renders the right column: a scrollable list of items.
 * Each item displays text, timestamp, and a delete button.
 *
 * React Concepts Demonstrated:
 * - Lists and Keys: Rendering arrays of components with unique keys
 * - Props: Receiving data and callbacks from parent
 * - Conditional Rendering: Different UI for loading, error, empty, and populated states
 * - Date Formatting: Converting ISO timestamps to human-readable format
 */

/**
 * @param {Object} props
 * @param {Array} props.items - Array of item objects to display
 * @param {Function} props.onItemDeleted - Callback fired when delete button clicked
 * @param {boolean} props.isLoading - Whether items are currently being fetched
 * @param {string} props.error - Error message to display if fetching failed
 */
export default function ItemList({ items, onItemDeleted, isLoading, error }) {
  /**
   * Formats a timestamp string to human-readable format
   *
   * @param {string} timestamp - ISO 8601 timestamp from database
   * @returns {string} Formatted date/time string
   */
  const formatTimestamp = (timestamp) => {
    // Create Date object from ISO string
    const date = new Date(timestamp);

    // Format options for toLocaleString
    // This creates format like: "10/20/2025, 3:45:30 PM"
    const options = {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    };

    return date.toLocaleString('en-US', options);
  };

  /**
   * Handles delete button click
   *
   * @param {string} id - ID of item to delete
   */
  const handleDelete = (id) => {
    // Optional: Add confirmation dialog for better UX
    // if (!confirm('Are you sure you want to delete this item?')) {
    //   return;
    // }

    // Call parent callback - parent handles actual API call
    onItemDeleted(id);
  };

  // Conditional Rendering: Show loading state
  if (isLoading) {
    return (
      <div className="item-list">
        <h2>Items</h2>
        <div className="loading">Loading items...</div>
      </div>
    );
  }

  // Conditional Rendering: Show error state
  if (error) {
    return (
      <div className="item-list">
        <h2>Items</h2>
        <div className="error-message">{error}</div>
      </div>
    );
  }

  // Conditional Rendering: Show empty state
  if (!items || items.length === 0) {
    return (
      <div className="item-list">
        <h2>Items</h2>
        <div className="empty-state">
          No items yet. Add your first item using the form on the left!
        </div>
      </div>
    );
  }

  // Main Rendering: Display list of items
  return (
    <div className="item-list">
      <h2>Items ({items.length})</h2>

      {/* Scrollable container for items */}
      <div className="items-container">
        {/*
          List Rendering with .map():
          - Transforms array of data into array of React elements
          - Each element needs a unique "key" prop for efficient updates
          - Key should be stable (not array index) - we use item.id (UUID)

          Why keys matter:
          - React uses keys to identify which items changed, added, or removed
          - Without keys, React re-renders entire list on any change (slow)
          - With keys, React only updates the changed items (fast)
        */}
        {items.map((item) => (
          <div key={item.id} className="item-card">
            {/* Item content */}
            <div className="item-content">
              <p className="item-text">{item.text}</p>
              <p className="item-timestamp">{formatTimestamp(item.created_at)}</p>
            </div>

            {/* Delete button */}
            <button
              className="delete-button"
              onClick={() => handleDelete(item.id)}
              title="Delete this item"
              aria-label={`Delete item: ${item.text}`}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
