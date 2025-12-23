#!/bin/sh
set -e

# Set default values if not present
export NGINX_PORT=${NGINX_PORT:-80}
export NGINX_HOST=${NGINX_HOST:-localhost}

# Process nginx template with environment variables
envsubst '${NGINX_PORT} ${NGINX_HOST}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf

echo "================================================"
echo "PDF Gator - Docker Container Starting"
echo "================================================"
echo "Port: $NGINX_PORT"
echo "Host: $NGINX_HOST"
echo "================================================"

# Execute the main command
exec "$@"
