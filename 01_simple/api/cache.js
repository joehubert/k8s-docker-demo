/**
 * Redis Cache Module
 *
 * This module implements a caching layer using Redis to reduce database load.
 *
 * Key Concepts:
 * - Cache-Aside Pattern: Application checks cache first, falls back to database,
 *   then updates cache. This is the most common caching strategy.
 *
 * - Redis Sorted Sets: We use ZSET to maintain items in chronological order.
 *   Each item's timestamp is the "score", allowing efficient range operations
 *   and automatic ordering without application-level sorting.
 *
 * - Why Redis: In-memory data structure store, extremely fast (sub-millisecond latency),
 *   supports complex data types, and is perfect for caching in distributed systems.
 *
 * Data Structure Design:
 * - Sorted Set "items:recent": Maps item IDs to timestamps (scores)
 *   Example: { "uuid-1": 1633024800, "uuid-2": 1633024900 }
 *   Allows us to: get N most recent items, remove oldest items, check existence
 *
 * - Individual Keys "item:{id}": Stores full item data as JSON
 *   Example: "item:uuid-1" -> '{"id":"uuid-1","text":"Hello","created_at":"..."}'
 *   Trade-off: Uses more memory but avoids database lookups for individual items
 */

const { createClient } = require('redis');

// Initialize Redis client with connection URL from environment
let redisClient;
let isConnected = false;

// Maximum items to cache (configurable via environment variable)
const MAX_ITEMS = parseInt(process.env.REDIS_MAX_ITEMS || '100', 10);

/**
 * Connects to Redis server and sets up error handling
 *
 * @returns {Promise<void>}
 * @throws {Error} If connection fails
 *
 * Note: In Kubernetes, this might initially fail if Redis pod isn't ready yet.
 * A production system would implement retry logic with exponential backoff.
 */
async function connect() {
  try {
    redisClient = createClient({
      url: process.env.REDIS_URL,
      // Retry strategy: exponential backoff for connection failures
      socket: {
        reconnectStrategy: (retries) => {
          // Max retry delay of 3 seconds
          if (retries > 10) {
            console.error('Redis connection failed after 10 retries');
            return new Error('Max retries reached');
          }
          return Math.min(retries * 100, 3000);
        },
      },
    });

    // Set up error handler before connecting
    redisClient.on('error', (err) => {
      console.error('Redis Client Error:', err);
      isConnected = false;
    });

    redisClient.on('connect', () => {
      console.log('Redis client connected');
      isConnected = true;
    });

    redisClient.on('ready', () => {
      console.log('Redis client ready to use');
    });

    await redisClient.connect();
    console.log('Successfully connected to Redis');
  } catch (error) {
    console.error('Failed to connect to Redis:', error);
    throw error;
  }
}

/**
 * Retrieves all cached items, ordered by timestamp (newest first)
 *
 * @returns {Promise<Array|null>} Array of items or null if cache miss
 *
 * Cache Hit: When all data is in Redis, we avoid database query entirely
 * Cache Miss: Returns null, signaling caller to fetch from database
 *
 * Performance: Redis sorted set operations are O(log N), much faster than
 * PostgreSQL query with ORDER BY on large datasets
 */
async function getAllItems() {
  if (!isConnected) {
    console.log('Redis not connected, cache miss');
    return null;
  }

  try {
    // ZREVRANGE returns items in reverse score order (highest/newest first)
    // 0 to -1 means "all items" in the sorted set
    // Time complexity: O(log N + M) where M is number of items returned
    const itemIds = await redisClient.zRevRange('items:recent', 0, -1);

    if (itemIds.length === 0) {
      console.log('Cache miss: no items in sorted set');
      return null;
    }

    // Fetch full item data for each ID
    // Promise.all runs these in parallel for better performance
    // Each GET is O(1), total time is O(N) but parallelized
    const items = await Promise.all(
      itemIds.map(async (id) => {
        const itemData = await redisClient.get(`item:${id}`);
        return itemData ? JSON.parse(itemData) : null;
      })
    );

    // Filter out any null values (shouldn't happen but defensive programming)
    const validItems = items.filter((item) => item !== null);

    console.log(`Cache hit: returned ${validItems.length} items from Redis`);
    return validItems;
  } catch (error) {
    console.error('Error fetching items from Redis:', error);
    // Return null to trigger database fallback
    return null;
  }
}

/**
 * Caches all items from the database (used after cache miss on GET)
 *
 * @param {Array} items - Array of item objects to cache
 * @returns {Promise<void>}
 *
 * Why cache all items: Since we fetch all items from DB anyway,
 * we cache them all at once to populate the cache for future requests.
 *
 * This is a "cache warming" operation - expensive now, but speeds up future requests.
 */
async function cacheAllItems(items) {
  if (!isConnected || items.length === 0) {
    return;
  }

  try {
    // Use pipeline for better performance - sends all commands in one network round-trip
    // Without pipeline: N network calls (one per command)
    // With pipeline: 1 network call with N commands batched together
    const pipeline = redisClient.multi();

    // Clear existing cache to ensure consistency
    pipeline.del('items:recent');

    for (const item of items) {
      const timestamp = new Date(item.created_at).getTime();

      // Add item ID to sorted set with timestamp as score
      // ZADD is O(log N) per item
      pipeline.zAdd('items:recent', {
        score: timestamp,
        value: item.id,
      });

      // Store full item data as JSON string
      // SET is O(1)
      pipeline.set(`item:${item.id}`, JSON.stringify(item));
    }

    // Execute all commands atomically
    await pipeline.exec();

    // Enforce cache size limit
    await enforceCacheLimit();

    console.log(`Cached ${items.length} items in Redis`);
  } catch (error) {
    console.error('Error caching items in Redis:', error);
    // Don't throw - caching is an optimization, not critical to functionality
  }
}

/**
 * Adds a single new item to the cache
 *
 * @param {Object} item - Item object with id, text, and created_at
 * @returns {Promise<void>}
 *
 * Called after POST /api/items to keep cache in sync with database
 */
async function addItem(item) {
  if (!isConnected) {
    return;
  }

  try {
    const timestamp = new Date(item.created_at).getTime();

    // Add to sorted set and store individual key
    await redisClient.zAdd('items:recent', {
      score: timestamp,
      value: item.id,
    });
    await redisClient.set(`item:${item.id}`, JSON.stringify(item));

    // Remove oldest items if we exceed the limit
    await enforceCacheLimit();

    console.log(`Added item ${item.id} to cache`);
  } catch (error) {
    console.error('Error adding item to Redis:', error);
  }
}

/**
 * Removes an item from the cache
 *
 * @param {string} id - UUID of item to remove
 * @returns {Promise<void>}
 *
 * Called after DELETE /api/items/:id to keep cache in sync
 * Must remove from both sorted set AND individual key
 */
async function removeItem(id) {
  if (!isConnected) {
    return;
  }

  try {
    // Remove from sorted set (affects getAllItems results)
    // ZREM is O(log N)
    await redisClient.zRem('items:recent', id);

    // Remove individual item key (frees memory)
    // DEL is O(1)
    await redisClient.del(`item:${id}`);

    console.log(`Removed item ${id} from cache`);
  } catch (error) {
    console.error('Error removing item from Redis:', error);
  }
}

/**
 * Enforces the maximum cache size limit by removing oldest items
 *
 * @returns {Promise<void>}
 *
 * Why this matters: Without a limit, cache memory usage grows unbounded.
 * This implements a simple LRU (Least Recently Used) eviction policy.
 *
 * How it works:
 * 1. Count items in sorted set
 * 2. If over limit, remove oldest items (lowest scores/timestamps)
 * 3. Also remove their individual keys to free memory
 */
async function enforceCacheLimit() {
  if (!isConnected) {
    return;
  }

  try {
    // Count items in sorted set
    // ZCARD is O(1) - Redis maintains count internally
    const count = await redisClient.zCard('items:recent');

    if (count > MAX_ITEMS) {
      const itemsToRemove = count - MAX_ITEMS;

      // Get IDs of oldest items
      // ZRANGE with limit is O(log N + M) where M is number returned
      const oldestIds = await redisClient.zRange(
        'items:recent',
        0,
        itemsToRemove - 1
      );

      // Remove oldest items from sorted set
      // ZREMRANGEBYRANK is O(log N + M)
      await redisClient.zRemRangeByRank('items:recent', 0, itemsToRemove - 1);

      // Remove individual item keys
      if (oldestIds.length > 0) {
        await redisClient.del(oldestIds.map((id) => `item:${id}`));
      }

      console.log(
        `Enforced cache limit: removed ${itemsToRemove} oldest items`
      );
    }
  } catch (error) {
    console.error('Error enforcing cache limit:', error);
  }
}

/**
 * Closes Redis connection gracefully
 * Called during application shutdown
 */
async function disconnect() {
  if (redisClient) {
    try {
      await redisClient.quit();
      console.log('Redis connection closed');
    } catch (error) {
      console.error('Error closing Redis connection:', error);
      throw error;
    }
  }
}

// Export functions for use in server.js
module.exports = {
  connect,
  getAllItems,
  cacheAllItems,
  addItem,
  removeItem,
  disconnect,
};
