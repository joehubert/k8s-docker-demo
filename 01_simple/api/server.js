/**
 * Express API Server
 *
 * This is the main entry point for our API service. It demonstrates:
 * - RESTful API design with Express.js
 * - Integration with PostgreSQL for persistent storage
 * - Redis caching for performance optimization
 * - CORS handling for cross-origin requests from the UI
 * - Health checks for Kubernetes liveness/readiness probes
 * - Graceful shutdown for container orchestration
 *
 * Architecture Flow:
 * 1. User interacts with React UI
 * 2. UI makes HTTP request to this API
 * 3. API checks Redis cache (fast path)
 * 4. If cache miss, query PostgreSQL (slow path)
 * 5. Return response to UI
 *
 * Why this architecture:
 * - Separation of concerns: UI, API, and database are independent services
 * - Horizontal scalability: Can run multiple API instances behind a load balancer
 * - Performance: Redis caching reduces database load and response times
 * - Resilience: If Redis fails, system still works (just slower)
 */

// Load environment variables from .env file (for local development)
// In Docker/Kubernetes, environment variables are injected by the runtime
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

// Import our database and cache modules
const db = require('./db');
const cache = require('./cache');

// Initialize Express application
const app = express();

// Configuration from environment variables with sensible defaults
const PORT = process.env.PORT || 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const NODE_ENV = process.env.NODE_ENV || 'development';

/**
 * Middleware Configuration
 *
 * Middleware functions execute in order for each request.
 * Think of them as a pipeline: Request → Middleware 1 → Middleware 2 → Route Handler → Response
 */

// CORS Middleware: Allows browser-based UI to make requests to this API
// Why needed: Browsers enforce Same-Origin Policy by default for security.
// If UI runs on localhost:3000 and API on localhost:3001, that's different origins.
// CORS headers tell the browser "it's okay to accept responses from this API"
//
// In production, CORS_ORIGIN should be specific (e.g., "https://myapp.com")
// In development, '*' is convenient but less secure
app.use(
  cors({
    origin: CORS_ORIGIN,
    methods: ['GET', 'POST', 'DELETE'], // Only allow necessary HTTP methods
    credentials: true, // Allow cookies/auth headers if needed
  })
);

// Body Parser Middleware: Parses JSON request bodies
// Without this, req.body would be undefined
// Limit prevents abuse (DoS attacks with huge payloads)
app.use(express.json({ limit: '1mb' }));

// Request Logging Middleware (simple version for demo purposes)
// In production, use a proper logging library (Winston, Pino, etc.)
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path}`);
  next(); // Pass control to next middleware
});

/**
 * API Routes
 */

/**
 * GET /api/items
 *
 * Retrieves all items, implementing cache-aside pattern:
 * 1. Check Redis cache first (fast path)
 * 2. If cache hit, return cached data immediately
 * 3. If cache miss, query PostgreSQL (slow path)
 * 4. Populate cache with database results
 * 5. Return data to client
 *
 * This pattern is called "lazy loading" - cache is populated on-demand
 *
 * Performance Impact:
 * - Cache hit: ~1-5ms response time
 * - Cache miss: ~50-200ms response time (depends on data size)
 * - After first miss, subsequent requests benefit from cache
 */
app.get('/api/items', async (req, res) => {
  try {
    // Try cache first
    let items = await cache.getAllItems();

    if (items !== null) {
      // Cache hit - return immediately
      console.log('Cache hit: returning cached items');
      return res.json(items);
    }

    // Cache miss - query database
    console.log('Cache miss: querying database');
    items = await db.getAllItems();

    // Populate cache for next request (async operation, don't wait)
    // We don't await this because we want to return response quickly
    // If caching fails, it's not critical - next request will try again
    cache.cacheAllItems(items).catch((err) => {
      console.error('Background cache population failed:', err);
    });

    // Return database results
    res.json(items);
  } catch (error) {
    console.error('Error in GET /api/items:', error);
    // 500 Internal Server Error - something went wrong on the server
    res.status(500).json({
      error: 'Failed to fetch items',
      // Only expose detailed error in development for security
      details: NODE_ENV === 'development' ? error.message : undefined,
    });
  }
});

/**
 * POST /api/items
 *
 * Creates a new item in both database and cache
 *
 * Request body: { "text": "item content" }
 * Response: { "id": "uuid", "text": "item content", "created_at": "timestamp" }
 *
 * Write-Through Pattern:
 * 1. Validate input
 * 2. Generate UUID (application-level, not database)
 * 3. Insert into PostgreSQL (source of truth)
 * 4. Add to Redis cache (optimization)
 * 5. Return created item to client
 *
 * Why generate UUID in application:
 * - Need same ID for both PostgreSQL and Redis
 * - Allows multiple API instances to generate IDs without coordination
 * - UUIDs are globally unique, no collision risk
 */
app.post('/api/items', async (req, res) => {
  try {
    const { text } = req.body;

    // Input validation
    if (!text || typeof text !== 'string') {
      // 400 Bad Request - client sent invalid data
      return res.status(400).json({
        error: 'Invalid request: "text" field is required and must be a string',
      });
    }

    // Trim whitespace and check for empty string
    const trimmedText = text.trim();
    if (trimmedText.length === 0) {
      return res.status(400).json({
        error: 'Invalid request: "text" cannot be empty',
      });
    }

    // Optional: Enforce max length (already constrained by VARCHAR(500) in DB)
    if (trimmedText.length > 500) {
      return res.status(400).json({
        error: 'Invalid request: "text" cannot exceed 500 characters',
      });
    }

    // Generate UUID for this item
    const id = uuidv4();

    // Insert into database (source of truth)
    const newItem = await db.createItem(id, trimmedText);

    // Add to cache asynchronously (don't block response)
    cache.addItem(newItem).catch((err) => {
      console.error('Failed to add item to cache:', err);
      // Not critical - cache can be rebuilt on next GET request
    });

    // 201 Created - resource successfully created
    res.status(201).json(newItem);
  } catch (error) {
    console.error('Error in POST /api/items:', error);
    res.status(500).json({
      error: 'Failed to create item',
      details: NODE_ENV === 'development' ? error.message : undefined,
    });
  }
});

/**
 * DELETE /api/items/:id
 *
 * Deletes an item from both database and cache
 *
 * URL parameter: id (UUID)
 * Response: 204 No Content (success) or 404 Not Found
 *
 * Cache Invalidation:
 * 1. Delete from PostgreSQL first (source of truth)
 * 2. If database deletion succeeds, remove from cache
 * 3. If item doesn't exist, return 404
 *
 * Order matters: If we removed from cache first and database deletion failed,
 * cache would be inconsistent. Always modify source of truth first.
 */
app.delete('/api/items/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Basic UUID format validation (optional but good practice)
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(id)) {
      // 400 Bad Request - invalid ID format
      return res.status(400).json({
        error: 'Invalid item ID format',
      });
    }

    // Delete from database
    const deleted = await db.deleteItem(id);

    if (!deleted) {
      // 404 Not Found - item doesn't exist
      return res.status(404).json({
        error: 'Item not found',
      });
    }

    // Remove from cache asynchronously
    cache.removeItem(id).catch((err) => {
      console.error('Failed to remove item from cache:', err);
      // Not critical - cache will be inconsistent until next full refresh
      // In production, might want to log this for monitoring
    });

    // 204 No Content - successful deletion, no response body needed
    res.status(204).send();
  } catch (error) {
    console.error('Error in DELETE /api/items/:id:', error);
    res.status(500).json({
      error: 'Failed to delete item',
      details: NODE_ENV === 'development' ? error.message : undefined,
    });
  }
});

/**
 * GET /health
 *
 * Health check endpoint for Kubernetes liveness and readiness probes
 *
 * Liveness Probe: Checks if application is running at all
 * - If this fails, Kubernetes will restart the pod
 * - Should always return 200 unless application is completely broken
 *
 * Readiness Probe: Checks if application is ready to serve traffic
 * - If this fails, Kubernetes removes pod from service load balancer
 * - Should return 200 only when dependencies (DB, Redis) are available
 *
 * For this demo, we keep it simple and just return 200 OK.
 * In production, you might check database connectivity, etc.
 */
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(), // Seconds since process started
  });
});

/**
 * 404 Handler for undefined routes
 * Must come after all other routes
 */
app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.path,
  });
});

/**
 * Global Error Handler
 * Must have 4 parameters (err, req, res, next) for Express to recognize it
 * Catches any errors that weren't handled in route handlers
 */
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    details: NODE_ENV === 'development' ? err.message : undefined,
  });
});

/**
 * Application Startup
 *
 * Connect to dependencies before starting the HTTP server
 * This ensures we fail fast if Redis or PostgreSQL are unavailable
 */
async function start() {
  try {
    // Connect to Redis
    // Note: We don't await database connection because pg.Pool connects lazily
    // The pool will connect on first query
    console.log('Connecting to Redis...');
    await cache.connect();

    // Start HTTP server
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`API server listening on port ${PORT}`);
      console.log(`Environment: ${NODE_ENV}`);
      console.log(`CORS origin: ${CORS_ORIGIN}`);
      console.log('Health check available at: /health');
    });

    /**
     * Graceful Shutdown Handler
     *
     * Why this matters in Kubernetes:
     * - When Kubernetes wants to stop a pod (scaling down, rolling update, etc.),
     *   it sends SIGTERM signal to the container
     * - We have a grace period (default 30 seconds) to clean up before SIGKILL
     * - Proper cleanup prevents:
     *   - Connection leaks to PostgreSQL
     *   - Orphaned Redis connections
     *   - In-flight requests being dropped
     *
     * Shutdown sequence:
     * 1. Stop accepting new connections
     * 2. Wait for existing requests to complete
     * 3. Close database and cache connections
     * 4. Exit process
     */
    const shutdown = async (signal) => {
      console.log(`${signal} received, starting graceful shutdown...`);

      // Stop accepting new connections
      server.close(async () => {
        console.log('HTTP server closed');

        try {
          // Close database connection pool
          await db.closePool();

          // Close Redis connection
          await cache.disconnect();

          console.log('All connections closed, exiting process');
          process.exit(0);
        } catch (error) {
          console.error('Error during shutdown:', error);
          process.exit(1);
        }
      });

      // Force shutdown after 25 seconds (before Kubernetes kills us)
      setTimeout(() => {
        console.error('Forced shutdown after timeout');
        process.exit(1);
      }, 25000);
    };

    // Register signal handlers
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT')); // Ctrl+C in terminal
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Start the application
start();
