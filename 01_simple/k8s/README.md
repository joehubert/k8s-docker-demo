# Kubernetes Manifests

This directory contains all Kubernetes manifest files for deploying the application.

## Quick Deployment

### All-in-One (Development)

```bash
# Apply all manifests in order
kubectl apply -f namespace.yaml
kubectl apply -f configmap-dev.yaml
kubectl apply -f secrets-dev.yaml
kubectl apply -f postgres-init-configmap.yaml
kubectl apply -f postgres-deployment.yaml
kubectl apply -f postgres-service.yaml
kubectl apply -f redis-deployment.yaml
kubectl apply -f redis-service.yaml
kubectl apply -f api-deployment.yaml
kubectl apply -f api-service.yaml
kubectl apply -f ui-deployment.yaml
kubectl apply -f ui-service.yaml
```

Or use a script:

```bash
#!/bin/bash
for f in namespace.yaml configmap-dev.yaml secrets-dev.yaml postgres-init-configmap.yaml postgres-deployment.yaml postgres-service.yaml redis-deployment.yaml redis-service.yaml api-deployment.yaml api-service.yaml ui-deployment.yaml ui-service.yaml; do
  kubectl apply -f $f
done
```

## Manifest Files

### Configuration
- `namespace.yaml` - Creates deployment-demo namespace
- `configmap-dev.yaml` - Development environment configuration
- `configmap-prod.yaml` - Production environment configuration
- `secrets-dev.yaml` - Development secrets (base64 encoded)
- `secrets-prod.yaml` - Production secrets (base64 encoded)
- `postgres-init-configmap.yaml` - Database initialization SQL

### PostgreSQL
- `postgres-deployment.yaml` - Database deployment (1 replica)
- `postgres-service.yaml` - ClusterIP service

### Redis
- `redis-deployment.yaml` - Cache deployment (1 replica)
- `redis-service.yaml` - ClusterIP service

### API
- `api-deployment.yaml` - API deployment (2 replicas)
- `api-service.yaml` - ClusterIP service

### UI
- `ui-deployment.yaml` - UI deployment (2 replicas)
- `ui-service.yaml` - NodePort service (external access)

## Deployment Order

**Important**: Deploy in this order to ensure dependencies are available:

1. **Namespace** - Create isolated environment
2. **ConfigMaps & Secrets** - Configuration before workloads
3. **Database** - PostgreSQL deployment and service
4. **Cache** - Redis deployment and service
5. **API** - Backend (depends on DB and Redis)
6. **UI** - Frontend (depends on API)

## Development vs Production

### Development Configuration

Uses `configmap-dev.yaml` and `secrets-dev.yaml`:
- Lower cache limits
- Permissive CORS
- Verbose logging
- External URLs for testing

Deploy with:
```bash
kubectl apply -f configmap-dev.yaml
kubectl apply -f secrets-dev.yaml
```

### Production Configuration

Uses `configmap-prod.yaml` and `secrets-prod.yaml`:
- Higher cache limits
- Restrictive CORS
- Minimal logging
- Internal service DNS

Deploy with:
```bash
kubectl apply -f configmap-prod.yaml
kubectl apply -f secrets-prod.yaml
```

To switch between environments, update deployment manifests to reference the correct ConfigMap/Secret names, then restart:

```bash
kubectl rollout restart deployment/api-deployment -n deployment-demo
```

## Useful Commands

### Viewing Resources

```bash
# All resources in namespace
kubectl get all -n deployment-demo

# Specific resource types
kubectl get pods -n deployment-demo
kubectl get services -n deployment-demo
kubectl get deployments -n deployment-demo

# Detailed information
kubectl describe pod <pod-name> -n deployment-demo
kubectl describe service <service-name> -n deployment-demo
```

### Logs

```bash
# View logs
kubectl logs <pod-name> -n deployment-demo

# Follow logs
kubectl logs -f <pod-name> -n deployment-demo

# Previous logs (if container restarted)
kubectl logs --previous <pod-name> -n deployment-demo

# All pods with label
kubectl logs -l app=api -n deployment-demo
```

### Exec into Pods

```bash
# Shell into pod
kubectl exec -it <pod-name> -n deployment-demo -- sh

# Run single command
kubectl exec <pod-name> -n deployment-demo -- ls -la
```

### Scaling

```bash
# Manual scaling
kubectl scale deployment api-deployment --replicas=3 -n deployment-demo

# Autoscaling (requires metrics-server)
kubectl autoscale deployment api-deployment \
  --min=2 --max=5 --cpu-percent=80 \
  -n deployment-demo
```

### Updates and Rollbacks

```bash
# Update image
kubectl set image deployment/api-deployment \
  api=yourregistry/api:v2 \
  -n deployment-demo

# Rollout status
kubectl rollout status deployment/api-deployment -n deployment-demo

# Rollout history
kubectl rollout history deployment/api-deployment -n deployment-demo

# Rollback
kubectl rollout undo deployment/api-deployment -n deployment-demo

# Rollback to specific revision
kubectl rollout undo deployment/api-deployment \
  --to-revision=2 \
  -n deployment-demo
```

### Port Forwarding

```bash
# Forward service
kubectl port-forward svc/ui-service 8080:80 -n deployment-demo

# Forward pod
kubectl port-forward <pod-name> 3001:3001 -n deployment-demo

# Access at http://localhost:8080 or http://localhost:3001
```

### Debugging

```bash
# Get events
kubectl get events -n deployment-demo --sort-by='.lastTimestamp'

# Describe for troubleshooting
kubectl describe pod <pod-name> -n deployment-demo

# Check resource usage
kubectl top pods -n deployment-demo
kubectl top nodes

# DNS debugging
kubectl run -it --rm debug --image=busybox -n deployment-demo -- sh
nslookup api-service
nslookup postgres-service
```

## Cleanup

```bash
# Delete all resources
kubectl delete namespace deployment-demo

# Or delete individually
kubectl delete -f ui-service.yaml
kubectl delete -f ui-deployment.yaml
kubectl delete -f api-service.yaml
kubectl delete -f api-deployment.yaml
kubectl delete -f redis-service.yaml
kubectl delete -f redis-deployment.yaml
kubectl delete -f postgres-service.yaml
kubectl delete -f postgres-deployment.yaml
kubectl delete -f postgres-init-configmap.yaml
kubectl delete -f secrets-dev.yaml
kubectl delete -f configmap-dev.yaml
kubectl delete -f namespace.yaml
```

## Notes

### Security
- Secrets are base64-encoded, NOT encrypted
- For production, use external secret managers:
  - HashiCorp Vault
  - AWS Secrets Manager
  - Azure Key Vault
  - External Secrets Operator

### Persistence
- This demo does NOT use persistent volumes
- Data is lost when pods restart
- For production, add PersistentVolumeClaims

### Networking
- ClusterIP: Internal services (DB, Redis, API)
- NodePort: External access (UI)
- For production, use Ingress or LoadBalancer

### Monitoring
- Add health check endpoints to all services
- Configure Prometheus for metrics
- Use Grafana for visualization
- Consider ELK stack for centralized logging
