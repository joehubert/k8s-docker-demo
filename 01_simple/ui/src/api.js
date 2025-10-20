/**
 * API Client Module
 *
 * This module encapsulates all HTTP communication with the backend API.
 *
 * Why separate API logic:
 * - Single source of truth for API endpoint URLs
 * - Consistent error handling across all requests
 * - Easy to mock for testing
 * - Cleaner component code (components don't need to know about fetch details)
 *
 * Environment Variables:
 * - VITE_API_URL: Base URL of the API service
 *   In Vite, environment variables must be prefixed with VITE_ to be exposed
 *   to the client-side code (security feature to prevent accidental leaks)
 */

// Get API base URL from environment variable, fallback to localhost for development
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

console.log('API Base URL:', API_BASE_URL); // Helpful for debugging deployment issues

/**
 * Fetches all items from the API
 *
 * @returns {Promise<Array>} Array of item objects
 * @throws {Error} If request fails or response is not OK
 *
 * HTTP Method: GET
 * Endpoint: /api/items
 * Response: JSON array of items
 */
export async function fetchItems() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/items`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      // credentials: 'include', // Uncomment if you need to send cookies for auth
    });

    // Check if response status is in success range (200-299)
    if (!response.ok) {
      // Try to extract error message from response body
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `HTTP error ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    // Re-throw with more context
    console.error('Failed to fetch items:', error);
    throw new Error(`Failed to fetch items: ${error.message}`);
  }
}

/**
 * Creates a new item via the API
 *
 * @param {string} text - Content of the item to create
 * @returns {Promise<Object>} The created item object with id, text, and created_at
 * @throws {Error} If request fails, validation fails, or response is not OK
 *
 * HTTP Method: POST
 * Endpoint: /api/items
 * Request Body: { "text": "..." }
 * Response: JSON object representing the created item
 */
export async function createItem(text) {
  // Client-side validation (faster feedback, reduces unnecessary API calls)
  // Note: Server still validates (never trust client!)
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    throw new Error('Item text cannot be empty');
  }

  if (text.length > 500) {
    throw new Error('Item text cannot exceed 500 characters');
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: text.trim() }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `HTTP error ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Failed to create item:', error);
    throw new Error(`Failed to create item: ${error.message}`);
  }
}

/**
 * Deletes an item via the API
 *
 * @param {string} id - UUID of the item to delete
 * @returns {Promise<void>}
 * @throws {Error} If request fails or item not found
 *
 * HTTP Method: DELETE
 * Endpoint: /api/items/:id
 * Response: 204 No Content (success) or error
 */
export async function deleteItem(id) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/items/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // 204 No Content is success, but has no body to parse
    if (response.status === 204) {
      return;
    }

    // Handle error responses
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      if (response.status === 404) {
        throw new Error('Item not found');
      }
      throw new Error(errorData.error || `HTTP error ${response.status}`);
    }
  } catch (error) {
    console.error('Failed to delete item:', error);
    throw new Error(`Failed to delete item: ${error.message}`);
  }
}
