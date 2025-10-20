# Kubernetes + Docker Deployment Demo

A comprehensive, full-stack application demonstrating Docker containerization and Kubernetes orchestration concepts. This is a **teaching project** with extensive comments and documentation to help you learn containerization and orchestration fundamentals.

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [What You'll Learn](#what-youll-learn)
- [Prerequisites](#prerequisites)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Local Development with Docker Compose](#local-development-with-docker-compose)
- [Kubernetes Deployment](#kubernetes-deployment)
- [Understanding the Components](#understanding-the-components)
- [Configuration: Development vs Production](#configuration-development-vs-production)
- [Testing the Application](#testing-the-application)
- [Troubleshooting](#troubleshooting)
- [Cleanup](#cleanup)
- [Next Steps](#next-steps)

## Overview

This project implements a simple full-stack application with the following stack:

- **Frontend**: React 18 + Vite (served by nginx in production)
- **Backend**: Node.js + Express.js REST API
- **Database**: PostgreSQL 15 (persistent storage)
- **Cache**: Redis 7 (performance optimization)

The application allows users to create, view, and delete text items. It demonstrates:
- Multi-tier architecture
- Microservices communication
- Caching strategies
- Container orchestration
- Service discovery
- Health checks and probes
- Horizontal scaling

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         Browser                             │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTP
                            ▼
                  ┌──────────────────┐
                  │   UI (React)     │
                  │   nginx:80       │
                  │   2 replicas     │
                  └────────┬─────────┘
                           │ HTTP
                           ▼
                  ┌──────────────────┐
                  │  API (Node.js)   │
                  │  Express:3001    │
                  │  2 replicas      │
                  └────┬────────┬────┘
                       │        │
           ┌───────────┘        └─────────────┐
           │                                   │
           ▼                                   ▼
  ┌────────────────┐                 ┌────────────────┐
  │   PostgreSQL   │                 │     Redis      │
  │     :5432      │                 │     :6379      │
  │   1 replica    │                 │   1 replica    │
  └────────────────┘                 └────────────────┘
```

### Request Flow

1. User interacts with React UI in browser
2. UI makes REST API calls to Express backend
3. API checks Redis cache first (fast path)
4. If cache miss, API queries PostgreSQL (slow path)
5. API updates cache with results
6. Response sent back to UI
7. UI updates display

## What You'll Learn

### Docker Concepts
- **Images**: Building container images with Dockerfile
- **Containers**: Running isolated application instances
- **Multi-stage builds**: Optimizing image size and security
- **Layer caching**: Speeding up builds
- **.dockerignore**: Excluding files from builds
- **Docker Compose**: Orchestrating multi-container applications

### Kubernetes Concepts
- **Pods**: Smallest deployable units
- **Deployments**: Managing replicated applications
- **Services**: Exposing and load balancing applications
- **ConfigMaps**: Managing configuration data
- **Secrets**: Managing sensitive data
- **Namespaces**: Organizing and isolating resources
- **Health Probes**: Liveness and readiness checks
- **Resource Management**: CPU and memory limits
- **Service Discovery**: Internal DNS for service communication
- **Horizontal Scaling**: Running multiple replicas

### Architecture Patterns
- **Microservices**: Decoupled, independently deployable services
- **Cache-Aside Pattern**: Reducing database load with Redis
- **12-Factor App**: Configuration via environment variables
- **Stateless Design**: Enabling horizontal scaling
- **Health Checks**: Self-healing and zero-downtime deployments

## Prerequisites

### Required Software

1. **Docker Desktop** (includes Docker and Docker Compose)
   - [Download Docker Desktop](https://www.docker.com/products/docker-desktop/)
   - Version 20.10+

2. **Kubernetes Cluster** (choose one):
   - **Minikube** (recommended for learning)
     ```bash
     # macOS
     brew install minikube

     # Windows (with Chocolatey)
     choco install minikube

     # Linux
     curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
     sudo install minikube-linux-amd64 /usr/local/bin/minikube
     ```

   - **kind** (Kubernetes in Docker)
     ```bash
     # macOS/Linux
     brew install kind

     # Or download binary from: https://kind.sigs.k8s.io/docs/user/quick-start/
     ```

   - **Docker Desktop Kubernetes** (built-in)
     - Enable in Docker Desktop settings

3. **kubectl** (Kubernetes CLI)
   ```bash
   # macOS
   brew install kubectl

   # Windows (with Chocolatey)
   choco install kubernetes-cli

   # Linux
   curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
   sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl
   ```

4. **Node.js** (optional, for local development without Docker)
   - Version 18+
   - [Download Node.js](https://nodejs.org/)

### Verify Installation

```bash
# Check Docker
docker --version
docker-compose --version

# Check Kubernetes
kubectl version --client

# Check Minikube (if using)
minikube version
```

## Project Structure

```
project-root/
├── api/                          # Node.js backend
│   ├── server.js                 # Express server with extensive comments
│   ├── db.js                     # PostgreSQL connection pooling
│   ├── cache.js                  # Redis caching logic
│   ├── package.json
│   ├── Dockerfile                # Multi-stage build
│   ├── .dockerignore
│   └── .env.example
├── ui/                           # React frontend
│   ├── src/
│   │   ├── App.jsx              # Main component
│   │   ├── components/
│   │   │   ├── ItemList.jsx     # Display items
│   │   │   └── ItemForm.jsx     # Create items
│   │   ├── api.js               # API client
│   │   └── main.jsx
│   ├── public/
│   ├── nginx.conf               # nginx configuration for SPA
│   ├── package.json
│   ├── Dockerfile               # Multi-stage build
│   └── .dockerignore
├── database/
│   └── init.sql                 # Database schema
├── k8s/                          # Kubernetes manifests
│   ├── namespace.yaml
│   ├── configmap-dev.yaml
│   ├── configmap-prod.yaml
│   ├── secrets-dev.yaml
│   ├── secrets-prod.yaml
│   ├── postgres-deployment.yaml
│   ├── postgres-service.yaml
│   ├── postgres-init-configmap.yaml
│   ├── redis-deployment.yaml
│   ├── redis-service.yaml
│   ├── api-deployment.yaml
│   ├── api-service.yaml
│   ├── ui-deployment.yaml
│   └── ui-service.yaml
├── docker-compose.yml           # Development environment
├── .gitignore
└── README.md (this file)
```

## Quick Start

### Option 1: Docker Compose (Fastest)

```bash
# Clone or navigate to project directory
cd /path/to/project

# Start all services
docker-compose up --build

# Access application
open http://localhost:3000
```

### Option 2: Kubernetes (Minikube)

```bash
# Start Minikube
minikube start

# Build and load images
docker build -t k8s-demo-api:v1 ./api
docker build --build-arg VITE_API_URL=http://localhost:3001 -t k8s-demo-ui:v1 ./ui
minikube image load k8s-demo-api:v1
minikube image load k8s-demo-ui:v1

# Apply Kubernetes manifests
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap-dev.yaml
kubectl apply -f k8s/secrets-dev.yaml
kubectl apply -f k8s/postgres-init-configmap.yaml
kubectl apply -f k8s/postgres-deployment.yaml
kubectl apply -f k8s/postgres-service.yaml
kubectl apply -f k8s/redis-deployment.yaml
kubectl apply -f k8s/redis-service.yaml
kubectl apply -f k8s/api-deployment.yaml
kubectl apply -f k8s/api-service.yaml
kubectl apply -f k8s/ui-deployment.yaml
kubectl apply -f k8s/ui-service.yaml

# Access UI
minikube service ui-service -n deployment-demo
```

## Local Development with Docker Compose

Docker Compose provides the easiest way to run the entire stack locally.

### Starting the Application

```bash
# Build images and start containers
docker-compose up --build

# Or run in detached mode (background)
docker-compose up -d --build
```

### What Happens

1. Docker Compose creates a custom network for service communication
2. PostgreSQL starts and runs `init.sql` to create schema
3. Redis starts (no initialization needed)
4. API builds, waits for dependencies, then starts
5. UI builds, connects to API, then starts

### Accessing Services

- **UI**: http://localhost:3000
- **API**: http://localhost:3001
- **PostgreSQL**: `localhost:5432`
- **Redis**: `localhost:6379`

### Viewing Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f api

# Last 50 lines
docker-compose logs --tail=50 api
```

### Stopping the Application

```bash
# Stop containers (keeps data)
docker-compose stop

# Stop and remove containers (loses data in this demo)
docker-compose down

# Stop, remove containers, and remove volumes
docker-compose down -v
```

### Rebuilding After Changes

```bash
# Rebuild specific service
docker-compose build api

# Rebuild and restart
docker-compose up -d --build api
```

## Kubernetes Deployment

Kubernetes deployment is more complex but provides production-grade features like self-healing, scaling, and rolling updates.

### Step 1: Start Kubernetes Cluster

#### Using Minikube

```bash
# Start cluster with adequate resources
minikube start --memory=4096 --cpus=2

# Verify cluster is running
kubectl cluster-info
kubectl get nodes
```

#### Using kind

```bash
# Create cluster
kind create cluster --name demo-cluster

# Verify
kubectl cluster-info
```

#### Using Docker Desktop

Enable Kubernetes in Docker Desktop settings, then verify:

```bash
kubectl config use-context docker-desktop
kubectl get nodes
```

### Step 2: Build and Push Images

For Minikube (loads images directly):

```bash
# Build API image
cd api
docker build -t k8s-demo-api:v1 .
minikube image load k8s-demo-api:v1

# Build UI image
cd ../ui
docker build --build-arg VITE_API_URL=http://localhost:3001 -t k8s-demo-ui:v1 .
minikube image load k8s-demo-ui:v1
```

For remote cluster (push to registry):

```bash
# Tag for your registry
docker tag k8s-demo-api:v1 yourregistry/k8s-demo-api:v1
docker tag k8s-demo-ui:v1 yourregistry/k8s-demo-ui:v1

# Push to registry
docker push yourregistry/k8s-demo-api:v1
docker push yourregistry/k8s-demo-ui:v1

# Update deployment manifests to use your registry images
```

### Step 3: Apply Kubernetes Manifests

```bash
# Create namespace
kubectl apply -f k8s/namespace.yaml

# Create configuration (choose dev or prod)
kubectl apply -f k8s/configmap-dev.yaml
kubectl apply -f k8s/secrets-dev.yaml
kubectl apply -f k8s/postgres-init-configmap.yaml

# Deploy database
kubectl apply -f k8s/postgres-deployment.yaml
kubectl apply -f k8s/postgres-service.yaml

# Deploy cache
kubectl apply -f k8s/redis-deployment.yaml
kubectl apply -f k8s/redis-service.yaml

# Wait for database and cache to be ready
kubectl wait --for=condition=ready pod -l app=postgres -n deployment-demo --timeout=60s
kubectl wait --for=condition=ready pod -l app=redis -n deployment-demo --timeout=60s

# Deploy API
kubectl apply -f k8s/api-deployment.yaml
kubectl apply -f k8s/api-service.yaml

# Wait for API to be ready
kubectl wait --for=condition=ready pod -l app=api -n deployment-demo --timeout=60s

# Deploy UI
kubectl apply -f k8s/ui-deployment.yaml
kubectl apply -f k8s/ui-service.yaml
```

### Step 4: Verify Deployment

```bash
# Check all resources
kubectl get all -n deployment-demo

# Check pod status
kubectl get pods -n deployment-demo

# Check services
kubectl get services -n deployment-demo

# View pod logs
kubectl logs -n deployment-demo -l app=api
kubectl logs -n deployment-demo -l app=ui

# Describe resources for debugging
kubectl describe pod <pod-name> -n deployment-demo
```

### Step 5: Access the Application

#### Minikube

```bash
# Open UI in browser
minikube service ui-service -n deployment-demo

# Or get URL manually
minikube ip  # Get cluster IP
# Then visit: http://<minikube-ip>:30080
```

#### Port Forwarding (works on any cluster)

```bash
# Forward UI service
kubectl port-forward svc/ui-service 8080:80 -n deployment-demo

# Access at http://localhost:8080
```

### Production Configuration

To use production config:

```bash
# Apply production ConfigMap and Secrets
kubectl apply -f k8s/configmap-prod.yaml
kubectl apply -f k8s/secrets-prod.yaml

# Update deployments to reference prod config
# Edit api-deployment.yaml and change:
#   configMapRef:
#     name: app-config-prod
#   secretRef:
#     name: app-secrets-prod

# Apply updated deployments
kubectl apply -f k8s/api-deployment.yaml

# Restart to pick up new config
kubectl rollout restart deployment/api-deployment -n deployment-demo
```

## Understanding the Components

### PostgreSQL (Database)

**Purpose**: Persistent storage for items

**Why PostgreSQL**:
- Reliable, ACID-compliant relational database
- Perfect for structured data with relationships
- Strong community and tooling support

**Configuration**:
- Single replica (no clustering in this demo)
- No persistent volume (data lost on pod restart)
- Initialized with `init.sql` schema
- For production: Use StatefulSet or managed database

**Files**:
- `database/init.sql`: Schema definition
- `k8s/postgres-deployment.yaml`: Kubernetes deployment
- `k8s/postgres-service.yaml`: ClusterIP service
- `k8s/postgres-init-configmap.yaml`: Initialization script

### Redis (Cache)

**Purpose**: In-memory cache for frequently accessed data

**Why Redis**:
- Extremely fast (sub-millisecond latency)
- Supports rich data structures (sorted sets, hashes, lists)
- Perfect for caching and reducing database load

**Caching Strategy**:
- Cache-aside pattern (check cache first, fallback to DB)
- Sorted sets maintain items in chronological order
- LRU eviction when cache limit reached
- Cache invalidation on delete operations

**Configuration**:
- Single replica (clustering beyond scope of demo)
- Configurable cache size via environment variable
- No persistence (cache rebuilt on restart)

**Files**:
- `api/cache.js`: Caching logic with detailed comments
- `k8s/redis-deployment.yaml`: Kubernetes deployment
- `k8s/redis-service.yaml`: ClusterIP service

### API (Node.js/Express)

**Purpose**: REST API backend, business logic

**Why Node.js + Express**:
- JavaScript full-stack (same language as frontend)
- Fast, event-driven, great for I/O operations
- Large ecosystem (npm packages)
- Simple and straightforward for APIs

**Endpoints**:
- `GET /api/items`: List all items
- `POST /api/items`: Create new item
- `DELETE /api/items/:id`: Delete item
- `GET /health`: Health check (for probes)

**Features**:
- Connection pooling for PostgreSQL
- Redis caching with sorted sets
- CORS handling for browser requests
- Graceful shutdown (important for Kubernetes)
- Request logging

**Scaling**:
- 2 replicas for high availability
- Stateless design enables horizontal scaling
- Service load balances across replicas

**Files**:
- `api/server.js`: Main Express server
- `api/db.js`: Database connection logic
- `api/cache.js`: Redis caching logic
- `k8s/api-deployment.yaml`: 2 replicas, health probes
- `k8s/api-service.yaml`: ClusterIP service

### UI (React + nginx)

**Purpose**: User interface

**Why React + Vite**:
- Modern, component-based UI framework
- Fast development experience with Vite
- Large community and ecosystem

**Why nginx for production**:
- Lightweight, high-performance web server
- Perfect for serving static files
- Handles React Router client-side routing

**Features**:
- Two-column layout (form + list)
- Real-time updates after create/delete
- Error handling and loading states
- Responsive design

**Scaling**:
- 2 replicas for availability
- Static files served by nginx (very efficient)
- Multiple replicas handle more concurrent users

**Files**:
- `ui/src/App.jsx`: Main application logic
- `ui/src/components/`: React components
- `ui/nginx.conf`: nginx configuration for SPA
- `k8s/ui-deployment.yaml`: 2 replicas
- `k8s/ui-service.yaml`: NodePort service (external access)

## Configuration: Development vs Production

### Environment Variables

| Variable | Development | Production | Notes |
|----------|------------|-----------|-------|
| `NODE_ENV` | `development` | `production` | Affects logging, error details |
| `REDIS_MAX_ITEMS` | `50` | `200` | Cache size limit |
| `CORS_ORIGIN` | `*` | Specific origin | Security: Restrict in production |
| `DATABASE_URL` | `postgres:5432` | `postgres-service:5432` | Service DNS |
| `API_URL` | `localhost:3001` | `api-service:3001` | Internal DNS |

### CORS Configuration

**Development**:
- `CORS_ORIGIN=*` allows any origin
- Convenient for local testing
- Browser doesn't block requests

**Production**:
- `CORS_ORIGIN=http://ui-service` or specific domain
- Security: Only allow trusted origins
- Prevents unauthorized cross-origin requests

### Logging

**Development**:
- Verbose logging
- Detailed error messages
- Stack traces visible to client

**Production**:
- Minimal logging (performance)
- Error details hidden from client (security)
- Use centralized logging (ELK, Datadog, etc.)

### Image Building

**Development** (Docker Compose):
- Built locally with `docker-compose up --build`
- Uses localhost URLs
- Includes dev dependencies

**Production** (Kubernetes):
- Built and pushed to container registry
- Uses internal service DNS
- Minimal image size (multi-stage builds)
- Only production dependencies

## Testing the Application

### Manual Testing

1. **Create an Item**:
   - Type text in the input field (left column)
   - Click "Add Item" button
   - Item appears in the list (right column)

2. **View Items**:
   - All items displayed with timestamps
   - Sorted by creation time (newest first)
   - List auto-scrolls if many items

3. **Delete an Item**:
   - Click the "×" button next to an item
   - Item removed immediately
   - Deleted from both cache and database

### API Testing with curl

```bash
# Health check
curl http://localhost:3001/health

# List items
curl http://localhost:3001/api/items

# Create item
curl -X POST http://localhost:3001/api/items \
  -H "Content-Type: application/json" \
  -d '{"text":"Test item from curl"}'

# Delete item (replace ID)
curl -X DELETE http://localhost:3001/api/items/<item-id>
```

### Verify Caching

```bash
# In Docker Compose
docker-compose exec redis redis-cli

# In Kubernetes
kubectl exec -it <redis-pod> -n deployment-demo -- redis-cli

# Redis commands
KEYS *                      # List all keys
ZRANGE items:recent 0 -1    # View sorted set
GET item:<id>               # View specific item
ZCARD items:recent          # Count items in cache
```

### Verify Database

```bash
# In Docker Compose
docker-compose exec postgres psql -U demo_user -d demo_db

# In Kubernetes
kubectl exec -it <postgres-pod> -n deployment-demo -- psql -U demo_user -d demo_db

# SQL commands
\dt                                  # List tables
SELECT * FROM items;                 # View all items
SELECT COUNT(*) FROM items;          # Count items
```

## Troubleshooting

### Docker Compose Issues

**Problem**: Port already in use

```bash
# Find process using port
lsof -i :3000  # macOS/Linux
netstat -ano | findstr :3000  # Windows

# Kill process or change port in docker-compose.yml
```

**Problem**: Database connection fails

```bash
# Check PostgreSQL logs
docker-compose logs postgres

# Verify database is ready
docker-compose exec postgres pg_isready -U demo_user
```

**Problem**: CORS errors in browser

- Check `CORS_ORIGIN` in `docker-compose.yml`
- Verify API is accessible: `curl http://localhost:3001/health`
- Check browser console for specific error

### Kubernetes Issues

**Problem**: Pods not starting

```bash
# Check pod status
kubectl get pods -n deployment-demo

# View pod logs
kubectl logs <pod-name> -n deployment-demo

# Describe pod for events
kubectl describe pod <pod-name> -n deployment-demo

# Common issues:
# - Image pull errors: Check image name and registry
# - CrashLoopBackOff: Check logs for application errors
# - Pending: Check resource availability (CPU, memory)
```

**Problem**: Service not accessible

```bash
# Check service endpoints
kubectl get endpoints -n deployment-demo

# Verify pods are ready
kubectl get pods -n deployment-demo

# Test service DNS resolution
kubectl run -it --rm debug --image=busybox -n deployment-demo -- nslookup api-service
```

**Problem**: ConfigMap or Secret not found

```bash
# List ConfigMaps
kubectl get configmaps -n deployment-demo

# List Secrets
kubectl get secrets -n deployment-demo

# Verify names match in deployment manifests
```

**Problem**: API can't connect to database

```bash
# Check database service
kubectl get svc postgres-service -n deployment-demo

# Test connectivity from API pod
kubectl exec -it <api-pod> -n deployment-demo -- sh
nc -zv postgres-service 5432

# Check database logs
kubectl logs <postgres-pod> -n deployment-demo
```

### General Debugging

**View all resources**:
```bash
kubectl get all -n deployment-demo
```

**Watch resources in real-time**:
```bash
kubectl get pods -n deployment-demo -w
```

**Shell into container**:
```bash
# Docker Compose
docker-compose exec api sh

# Kubernetes
kubectl exec -it <pod-name> -n deployment-demo -- sh
```

**Check resource usage**:
```bash
# Docker Compose
docker stats

# Kubernetes
kubectl top nodes
kubectl top pods -n deployment-demo
```

## Cleanup

### Docker Compose

```bash
# Stop and remove containers
docker-compose down

# Remove containers and volumes
docker-compose down -v

# Remove images
docker rmi k8s-docker-demo_api
docker rmi k8s-docker-demo_ui
```

### Kubernetes

```bash
# Delete all resources in namespace
kubectl delete namespace deployment-demo

# Or delete individually
kubectl delete -f k8s/

# Delete Minikube cluster
minikube delete

# Delete kind cluster
kind delete cluster --name demo-cluster
```

### Docker Cleanup

```bash
# Remove unused images
docker image prune

# Remove all stopped containers, unused networks, dangling images
docker system prune

# Remove everything (careful!)
docker system prune -a --volumes
```

## Next Steps

### Enhancements

1. **Add Persistence**:
   - Create PersistentVolume and PersistentVolumeClaim
   - Mount volumes in PostgreSQL and Redis deployments
   - Test data persistence across pod restarts

2. **Implement Ingress**:
   - Install Ingress Controller (nginx, traefik)
   - Create Ingress resource for UI
   - Configure SSL/TLS certificates
   - Path-based routing for multiple services

3. **Add Authentication**:
   - Implement JWT authentication
   - Protect API endpoints
   - Add login UI
   - Store sessions in Redis

4. **Monitoring and Logging**:
   - Deploy Prometheus and Grafana
   - Add custom metrics
   - Configure alerts
   - Centralized logging with ELK stack

5. **CI/CD Pipeline**:
   - GitHub Actions or GitLab CI
   - Automated testing
   - Automated image building
   - Automated deployment to Kubernetes

6. **Database Migrations**:
   - Use Flyway or Liquibase
   - Version-controlled schema changes
   - Automated migration on deployment

7. **Horizontal Pod Autoscaling**:
   - Configure HPA based on CPU/memory
   - Load testing with Apache Bench or k6
   - Observe automatic scaling

8. **StatefulSet for PostgreSQL**:
   - Convert to StatefulSet
   - Configure streaming replication
   - Test failover scenarios

### Learning Resources

- **Docker**: [Official Documentation](https://docs.docker.com/)
- **Kubernetes**: [Official Documentation](https://kubernetes.io/docs/)
- **12-Factor App**: [https://12factor.net/](https://12factor.net/)
- **React**: [Official Documentation](https://react.dev/)
- **Express.js**: [Official Documentation](https://expressjs.com/)

### Related Concepts

- **Service Mesh**: Istio, Linkerd (advanced networking)
- **Helm**: Package manager for Kubernetes
- **Operators**: Custom Kubernetes controllers
- **GitOps**: ArgoCD, Flux (declarative deployments)
- **Serverless**: Knative, AWS Lambda

---

**Happy Learning!** If you have questions or find issues, feel free to open an issue or contribute improvements.
