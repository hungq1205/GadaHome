FROM nginx:1.27-alpine

ARG MAPLIBRE_VERSION=4.7.1

# Đóng gói sẵn MapLibre GL JS vào image để Web UI chạy 100% offline (không phụ thuộc CDN)
RUN mkdir -p /usr/share/nginx/html/vendor && \
    wget -qO /usr/share/nginx/html/vendor/maplibre-gl.js \
      "https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js" && \
    wget -qO /usr/share/nginx/html/vendor/maplibre-gl.css \
      "https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css" && \
    test -s /usr/share/nginx/html/vendor/maplibre-gl.js && \
    test -s /usr/share/nginx/html/vendor/maplibre-gl.css

COPY index.html styles.css app.js /usr/share/nginx/html/

EXPOSE 80
