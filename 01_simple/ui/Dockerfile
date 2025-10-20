# ==============================================================================
# UI Service Dockerfile (Multi-Stage Build)
# ==============================================================================
#
# This Dockerfile demonstrates MULTI-STAGE BUILDS - a powerful Docker feature
# for optimizing image size and security.
#
# What is a Multi-Stage Build?
# - Multiple FROM instructions in one Dockerfile
# - Each FROM starts a new stage with its own base image
# - You can copy artifacts from one stage to another
# - Final image only contains what's in the last stage
#
# Why use Multi-Stage Builds?
# - Dramatically reduces final image size
# - Build stage has all build tools (Node.js, npm, etc.)
# - Runtime stage only has what's needed to serve the app (nginx)
# - More secure: Build tools and source code aren't in production image
#
# Example sizes:
# - Single stage (with Node.js): ~200MB
# - Multi-stage (nginx only): ~25MB
# - 8x smaller image!
#
# ==============================================================================

# ==============================================================================
# STAGE 1: Build Stage
# ==============================================================================
# This stage compiles the React application into static files
# All build dependencies exist here and are discarded after this stage

FROM node:18-alpine AS builder

# Why name the stage "builder"?
# - Allows later stages to reference it: COPY --from=builder
# - Makes Dockerfile more readable and maintainable
# - Can target specific stages for debugging: docker build --target builder

LABEL stage=builder
LABEL description="Build stage for compiling React application"

# Set working directory
WORKDIR /app

# Copy package files for dependency installation
# Leverages Docker layer caching (same as API Dockerfile)
COPY package*.json ./

# Install ALL dependencies (including devDependencies)
# devDependencies are needed for build tools (Vite, React plugins, etc.)
# We use npm ci for reproducible builds
RUN npm ci

# Copy source code
# This includes:
# - src/ directory (React components)
# - public/ directory (static assets)
# - vite.config.js (build configuration)
# - index.html (entry point)
COPY . .

# Build argument for API URL
# ARG creates a build-time variable that can be passed during build
# Unlike ENV, ARG is not available at runtime
#
# Build-time vs Runtime configuration:
# - Build-time (ARG): Baked into the static files, can't change without rebuild
# - Runtime (ENV): Can be changed when starting container
#
# For React/Vite apps, API URL must be build-time because Vite
# embeds environment variables into the bundled JavaScript
#
# Build command example:
# docker build --build-arg VITE_API_URL=http://api:3001 -t ui:v1 .
ARG VITE_API_URL=http://localhost:3001

# Make ARG available as ENV for build process
# Vite reads environment variables during build
ENV VITE_API_URL=${VITE_API_URL}

# Run production build
# Vite will:
# - Bundle and minify JavaScript
# - Optimize CSS
# - Process and optimize images
# - Generate source maps (if configured)
# - Output everything to /app/dist directory
#
# Production optimizations:
# - Tree shaking (removes unused code)
# - Minification (reduces file size)
# - Code splitting (lazy loading for faster initial load)
RUN npm run build

# At this point, /app/dist contains static files ready to serve
# This dist directory is all we need for the runtime stage

# ==============================================================================
# STAGE 2: Production Stage
# ==============================================================================
# This stage creates the final image that will run in production
# It only contains nginx and the built static files

FROM nginx:1.25-alpine AS production

# Why nginx?
# - Lightweight, high-performance web server
# - Perfect for serving static files (HTML, CSS, JS, images)
# - Battle-tested in production for decades
# - Alpine variant is only ~40MB
#
# Alternatives considered:
# - Node.js with serve package: Heavier, overkill for static files
# - Apache: More features than needed, larger image
# - Caddy: Good but nginx is more standard

LABEL maintainer="demo@example.com"
LABEL description="UI service serving React application with nginx"
LABEL version="1.0"

# Copy custom nginx configuration
# nginx.conf configures how nginx serves our React app
# Important for SPA (Single Page Application) routing
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Why custom nginx config for React:
# - React Router uses client-side routing
# - URLs like /about or /user/123 should serve index.html
# - Without custom config, nginx would return 404 for these routes
# - Our config uses try_files to fallback to index.html

# Copy built static files from builder stage
# --from=builder references the named build stage
# This is the magic of multi-stage builds!
COPY --from=builder /app/dist /usr/share/nginx/html

# What gets copied:
# - index.html (entry point)
# - JavaScript bundles (React code)
# - CSS files (styles)
# - Images and other static assets
# - All optimized and ready to serve

# nginx default configuration:
# - Listens on port 80
# - Serves files from /usr/share/nginx/html
# - Runs as nginx user (not root)
EXPOSE 80

# Health check for nginx
# Checks if nginx is responding to requests
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost/ || exit 1

# No CMD needed - nginx:alpine image includes:
# CMD ["nginx", "-g", "daemon off;"]
# This starts nginx in foreground (required for containers)

# ==============================================================================
# Multi-Stage Build Comparison
# ==============================================================================
#
# Single-Stage Approach (if we didn't use multi-stage):
# - Final image would include:
#   - Node.js runtime (~50MB)
#   - npm (~5MB)
#   - All node_modules including devDependencies (~200MB)
#   - Source code (security risk)
#   - Build tools (unnecessary at runtime)
# - Total: ~300MB+
#
# Multi-Stage Approach (what we're doing):
# - Final image includes:
#   - nginx (~40MB)
#   - Built static files (~5MB)
# - Total: ~45MB
#
# Benefits:
# - 85% smaller image size
# - Faster deployments and scaling
# - Reduced attack surface (no build tools)
# - Lower storage and bandwidth costs
# - Better security (no source code in production image)
#
# ==============================================================================
# Build Commands
# ==============================================================================
#
# Development build (uses localhost API):
# docker build -t k8s-demo-ui:dev .
#
# Production build (custom API URL):
# docker build --build-arg VITE_API_URL=http://api-service:3001 -t k8s-demo-ui:v1 .
#
# Target specific stage (for debugging):
# docker build --target builder -t k8s-demo-ui:builder .
#
# Run locally:
# docker run -p 3000:80 k8s-demo-ui:v1
# (Note: Exposes container port 80 as host port 3000)
#
# ==============================================================================
