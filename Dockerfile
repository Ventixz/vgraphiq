# Runs the tests, then serves only the site files, as a non-root user on port 8080.
FROM node:24-alpine AS test
WORKDIR /app
COPY package.json ./
COPY js js
COPY tests tests
RUN npm test && touch /tests-passed

FROM nginxinc/nginx-unprivileged:stable-alpine-slim
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets
COPY css /usr/share/nginx/html/css
COPY js /usr/share/nginx/html/js
COPY practice /usr/share/nginx/html/practice
# makes the build depend on the test stage
COPY --from=test /tests-passed /tmp/tests-passed
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=2s CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
