# Farther Design MCP server
# Builds from the repo root so mcp/src/ds.js can resolve the design-system
# content one level up (library/, data/, guidelines/, assets/*/manifest.json).
# Image binaries are excluded by .dockerignore and served as raw GitHub URLs.

FROM node:22-alpine

WORKDIR /app

# Install dependencies for the MCP service only.
COPY mcp/package.json mcp/package-lock.json mcp/
RUN cd mcp && npm install --omit=dev --no-audit --no-fund

# Copy the design-system source (image .jpg/.png binaries excluded in .dockerignore).
COPY . .

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "mcp/src/server.js"]