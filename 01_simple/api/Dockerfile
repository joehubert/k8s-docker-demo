# ==============================================================================
# API Service Dockerfile
# ==============================================================================
#
# This Dockerfile builds a container image for the Node.js API service.
#
# What is a Dockerfile?
# - Blueprint for building a Docker image
# - Contains instructions for assembling the image layer by layer
# - Each instruction creates a new layer in the image
#
# What is a Docker Image?
# - Read-only template containing application code, runtime, dependencies
# - Built from Dockerfile instructions
# - Can be shared via container registries (Docker Hub, etc.)
#
# What is a Docker Container?
# - Running instance of an image
# - Isolated process with its own filesystem, network, process tree
# - Lightweight compared to VMs (shares host OS kernel)
#
# ==============================================================================

# ------------------------------------------------------------------------------
# Base Image Selection
# ------------------------------------------------------------------------------
# FROM specifies the base image to build upon
# node:18-alpine = Official Node.js 18 image based on Alpine Linux
#
# Why Alpine?
# - Minimal Linux distribution (~5MB vs ~100MB+ for Ubuntu-based images)
# - Smaller images = faster builds, faster deployments, less storage
# - Security: Fewer packages = smaller attack surface
# - Trade-off: Some native modules may have compatibility issues
#
# Image tags best practices:
# - Use specific version (18-alpine) not 'latest' for reproducibility
# - 'latest' can change unexpectedly, breaking builds
FROM node:18-alpine

# ------------------------------------------------------------------------------
# Metadata Labels
# ------------------------------------------------------------------------------
# LABEL adds metadata to the image (doesn't affect functionality)
# Useful for documentation, automation, and image management
LABEL maintainer="demo@example.com"
LABEL description="Node.js API service for K8s demo"
LABEL version="1.0"

# ------------------------------------------------------------------------------
# Working Directory
# ------------------------------------------------------------------------------
# WORKDIR sets the working directory for subsequent instructions
# If directory doesn't exist, it's created automatically
#
# Why /app is common:
# - Convention in containerized applications
# - Separates application files from system files
# - Makes paths predictable and consistent
WORKDIR /app

# ------------------------------------------------------------------------------
# Dependency Installation
# ------------------------------------------------------------------------------
# Copy package files first (before copying application code)
# This leverages Docker's layer caching:
# - If package.json hasn't changed, Docker reuses cached layer
# - Skips npm install (which can be slow)
# - Only re-runs if package files change
#
# Layer caching optimization:
# Step 1: Copy package files → Layer A
# Step 2: Run npm install → Layer B (cached unless package files change)
# Step 3: Copy source code → Layer C (doesn't invalidate Layer B)
#
# If we copied everything at once, changing any source file would
# invalidate the npm install cache, making builds much slower
COPY package*.json ./

# Install dependencies
# npm ci (clean install) is preferred over npm install in containers because:
# - Faster: Uses package-lock.json for exact versions, skips version resolution
# - Deterministic: Always installs exact versions from lock file
# - Cleaner: Removes node_modules before installing (fresh install)
# - Better for CI/CD: Fails if package.json and package-lock.json are out of sync
#
# --only=production would skip devDependencies to reduce image size
# We install all dependencies for flexibility in this demo
RUN npm ci

# ------------------------------------------------------------------------------
# Application Code
# ------------------------------------------------------------------------------
# Copy application source code
# This comes AFTER dependency installation to maximize cache efficiency
# Changing source code won't invalidate the npm install layer
COPY . .

# ------------------------------------------------------------------------------
# User Security
# ------------------------------------------------------------------------------
# By default, containers run as root user (UID 0)
# Running as root is a security risk:
# - If container is compromised, attacker has root privileges
# - Can potentially escape container and affect host system
#
# Best practice: Run as non-root user
# Alpine Linux includes 'node' user (created by node base image)
USER node

# Note: Files copied before USER instruction are owned by root
# In production, you might want to:
# - Create files as node user: COPY --chown=node:node . .
# - Or change ownership: RUN chown -R node:node /app

# ------------------------------------------------------------------------------
# Network Configuration
# ------------------------------------------------------------------------------
# EXPOSE documents which port the container listens on
# This is metadata only - doesn't actually publish the port
# Actual port publishing happens at runtime with 'docker run -p' or in K8s Service
#
# Why document it:
# - Helps other developers understand the container
# - Some tools (docker-compose) can use this for automatic mapping
# - Shows intent: "this service expects to be accessed on this port"
EXPOSE 3001

# ------------------------------------------------------------------------------
# Health Check (Optional but Recommended)
# ------------------------------------------------------------------------------
# HEALTHCHECK tells Docker how to test if container is healthy
# Docker/Kubernetes can use this to restart unhealthy containers
#
# Parameters:
# --interval: How often to check (default: 30s)
# --timeout: How long to wait for response (default: 30s)
# --start-period: Grace period before first check (default: 0s)
# --retries: Number of failures before marking unhealthy (default: 3)
#
# The command should exit 0 for healthy, 1 for unhealthy
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))"

# ------------------------------------------------------------------------------
# Startup Command
# ------------------------------------------------------------------------------
# CMD specifies the default command to run when container starts
# This can be overridden at runtime
#
# Two forms:
# - Shell form: CMD npm start (runs in /bin/sh -c)
# - Exec form: CMD ["npm", "start"] (runs directly, no shell)
#
# Exec form is preferred because:
# - Process runs as PID 1 (can receive signals properly)
# - Shell form creates extra shell process
# - Better signal handling (SIGTERM for graceful shutdown)
#
# Why 'node server.js' instead of 'npm start':
# - npm doesn't forward signals to Node.js process properly
# - Direct node execution allows graceful shutdown handlers to work
# - npm is not needed at runtime (development tool)
CMD ["node", "server.js"]

# ------------------------------------------------------------------------------
# Summary of Image Layers
# ------------------------------------------------------------------------------
# This Dockerfile creates the following layers:
# 1. Base image (node:18-alpine)
# 2. Metadata labels
# 3. WORKDIR creation
# 4. Copy package files
# 5. npm ci installation
# 6. Copy source code
# 7. USER change
# 8. EXPOSE metadata
# 9. HEALTHCHECK metadata
# 10. CMD metadata
#
# Each layer is cached independently. Changing a layer invalidates
# all subsequent layers, so order matters for build performance.
#
# To build this image:
# docker build -t k8s-demo-api:v1 .
#
# To run locally:
# docker run -p 3001:3001 --env-file .env k8s-demo-api:v1
# ==============================================================================
