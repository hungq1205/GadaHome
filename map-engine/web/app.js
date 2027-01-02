/* ==========================================================================
   Local Map Stack — Web UI (MapLibre GL JS + Photon + OSRM)
   Tất cả API đều gọi qua Nginx Gateway cùng origin (không CORS, 100% local)
   ========================================================================== */

(() => {
  "use strict";

  // Trung tâm mặc định: Hồ Hoàn Kiếm, Hà Nội
  const HANOI_CENTER = [105.8542, 21.0285];
  const DEFAULT_ZOOM = 13;

  const API = {
    tilesBase: "/tiles",
    geocode: "/geocode/api",
    reverse: "/geocode/reverse",
    routeCar: "/route/car/route/v1/driving",
    routeFoot: "/route/foot/route/v1/foot",
    nearestCar: "/route/car/nearest/v1/driving",
    nearestFoot: "/route/foot/nearest/v1/foot",
  };

  // Trạng thái ứng dụng
  const state = {
    map: null,
    mode: "car", // "car" | "foot"
    origin: null, // { lon, lat, label }
    dest: null, // { lon, lat, label }
    selectedPlace: null,
    pickTarget: null, // "origin" | "dest" | null
    routes: [],
    selectedRouteIndex: 0,
    markers: {
      search: null,
      origin: null,
      dest: null,
    },
    activePopup: null,
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const el = {
    sidebar: $("sidebar"),
    sidebarToggle: $("sidebar-toggle"),
    sidebarCollapse: $("sidebar-collapse"),
    styleSelect: $("style-select"),
    tabSearch: $("tab-search"),
    tabRoute: $("tab-route"),
    panelSearch: $("panel-search"),
    panelRoute: $("panel-route"),
    searchInput: $("search-input"),
    searchClear: $("search-clear"),
    searchResults: $("search-results"),
    quickPlaces: $("quick-places"),
    placeCard: $("place-card"),
    placeName: $("place-name"),
    placeAddress: $("place-address"),
    placeBadge: $("place-badge"),
    placeCoords: $("place-coords"),
    placeSetOrigin: $("place-set-origin"),
    placeSetDest: $("place-set-dest"),
    modeCar: $("mode-car"),
    modeFoot: $("mode-foot"),
    originInput: $("origin-input"),
    destInput: $("dest-input"),
    originResults: $("origin-results"),
    destResults: $("dest-results"),
    pickOriginBtn: $("pick-origin-btn"),
    pickDestBtn: $("pick-dest-btn"),
    calcRouteBtn: $("calc-route-btn"),
    swapRouteBtn: $("swap-route-btn"),
    clearRouteBtn: $("clear-route-btn"),
    demoRouteBtn: $("demo-route-btn"),
    routeMessage: $("route-message"),
    routeAlternatives: $("route-alternatives"),
    stepsContainer: $("steps-container"),
    stepsList: $("steps-list"),
    pickBanner: $("pick-banner"),
    pickBannerText: $("pick-banner-text"),
    pickCancelBtn: $("pick-cancel-btn"),
    coordsBar: $("coords-bar"),
    mapErrorOverlay: $("map-error-overlay"),
    mapErrorMsg: $("map-error-msg"),
    retryMapBtn: $("retry-map-btn"),
    stTiles: $("st-tiles"),
    stPhoton: $("st-photon"),
    stCar: $("st-car"),
    stFoot: $("st-foot"),
    stRefresh: $("st-refresh"),
  };

  // =========================================================================
  // Tiện ích định dạng & an toàn HTML
  // =========================================================================
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDistance(meters) {
    if (meters == null || Number.isNaN(meters)) return "0 m";
    if (meters < 1000) return `${Math.round(meters)} m`;
    return `${(meters / 1000).toFixed(meters < 10000 ? 2 : 1)} km`;
  }

  function formatDuration(seconds) {
    if (seconds == null || Number.isNaN(seconds)) return "0 phút";
    const mins = Math.max(1, Math.round(seconds / 60));
    if (mins < 60) return `${mins} phút`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h} giờ ${m} phút` : `${h} giờ`;
  }

  function formatPhotonFeature(feature) {
    const p = feature.properties || {};
    const [lon, lat] = feature.geometry.coordinates;

    const streetLine = [p.housenumber, p.street].filter(Boolean).join(" ");
    const name = p.name || streetLine || p.district || p.city || `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

    const addressParts = [];
    if (streetLine && streetLine !== name) addressParts.push(streetLine);
    if (p.district && p.district !== name) addressParts.push(p.district);
    if (p.locality && p.locality !== name && p.locality !== p.district) addressParts.push(p.locality);
    if (p.city && p.city !== name) addressParts.push(p.city);
    if (p.state && p.state !== p.city && p.state !== name) addressParts.push(p.state);
    if (p.country) addressParts.push(p.country);

    return {
      lon,
      lat,
      name,
      address: addressParts.join(", ") || "Việt Nam",
      category: p.osm_value || p.type || "địa điểm",
      label: addressParts.length > 0 ? `${name} — ${addressParts.slice(0, 2).join(", ")}` : name,
    };
  }

  function createPinElement(type, text) {
    const div = document.createElement("div");
    div.className = `custom-marker ${type}`;
    const span = document.createElement("span");
    span.textContent = text;
    div.appendChild(span);
    return div;
  }

  // =========================================================================
  // Khởi tạo MapLibre GL JS & tự động nhận diện Style từ TileServer GL
  // =========================================================================
  async function fetchAvailableStyles() {
    const res = await fetch(`${API.tilesBase}/styles.json`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const styles = await res.json();
    if (!Array.isArray(styles) || styles.length === 0) {
      throw new Error("TileServer GL chưa có style nào được nạp.");
    }
    return styles;
  }

  function normalizeStyleUrl(styleObj) {
    if (styleObj && styleObj.url) {
      try {
        const parsed = new URL(styleObj.url, window.location.origin);
        return parsed.pathname + parsed.search;
      } catch {
        return styleObj.url;
      }
    }
    return `${API.tilesBase}/styles/${styleObj.id}/style.json`;
  }

  async function initMap() {
    el.mapErrorOverlay.classList.add("hidden");

    let styles;
    try {
      styles = await fetchAvailableStyles();
    } catch (err) {
      el.mapErrorMsg.innerHTML =
        `Không thể tải danh sách style từ <code>/tiles/styles.json</code> (${escapeHtml(err.message)}). ` +
        `Hãy chắc chắn bạn đã chạy <code>prepare-data</code> và <code>docker compose up -d --build</code>.`;
      el.mapErrorOverlay.classList.remove("hidden");
      return;
    }

    // Hiển thị bộ chọn style nếu TileServer có từ 2 style trở lên
    if (styles.length > 1) {
      el.styleSelect.innerHTML = styles
        .map((s) => `<option value="${escapeHtml(normalizeStyleUrl(s))}">${escapeHtml(s.name || s.id)}</option>`)
        .join("");
      el.styleSelect.classList.remove("hidden");
      el.styleSelect.onchange = () => {
        if (state.map) {
          state.map.setStyle(el.styleSelect.value);
          state.map.once("styledata", () => {
            ensureRouteLayers();
            renderRoutesOnMap();
          });
        }
      };
    }

    const initialStyleUrl = normalizeStyleUrl(styles[0]);

    state.map = new maplibregl.Map({
      container: "map",
      style: initialStyleUrl,
      center: HANOI_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: true,
    });

    state.map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    state.map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: "metric" }), "bottom-right");

    state.map.on("load", () => {
      ensureRouteLayers();
    });

    state.map.on("mousemove", (e) => {
      const { lng, lat } = e.lngLat;
      el.coordsBar.textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)} • Zoom ${state.map.getZoom().toFixed(1)}`;
    });

    state.map.on("zoom", () => {
      const c = state.map.getCenter();
      el.coordsBar.textContent = `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)} • Zoom ${state.map.getZoom().toFixed(1)}`;
    });

    state.map.on("click", handleMapClick);
  }

  function ensureRouteLayers() {
    if (!state.map) return;

    if (!state.map.getSource("routes-source")) {
      state.map.addSource("routes-source", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      // Tuyến thay thế (màu xám xanh)
      state.map.addLayer({
        id: "routes-alt-line",
        type: "line",
        source: "routes-source",
        filter: ["==", ["get", "selected"], false],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#94a3b8",
          "line-width": 5,
          "line-opacity": 0.75,
        },
      });

      // Viền ngoài tuyến chính
      state.map.addLayer({
        id: "routes-main-casing",
        type: "line",
        source: "routes-source",
        filter: ["==", ["get", "selected"], true],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#1e3a8a",
          "line-width": 8.5,
          "line-opacity": 0.9,
        },
      });

      // Đường tuyến chính
      state.map.addLayer({
        id: "routes-main-line",
        type: "line",
        source: "routes-source",
        filter: ["==", ["get", "selected"], true],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#3b82f6",
          "line-width": 5.5,
          "line-opacity": 1,
        },
      });

      // Cho phép nhấp vào tuyến thay thế để chuyển chọn
      state.map.on("click", "routes-alt-line", (e) => {
        if (!e.features || !e.features.length) return;
        const idx = Number(e.features[0].properties.routeIndex);
        if (!Number.isNaN(idx)) {
          selectRouteAlternative(idx);
        }
      });

      state.map.on("mouseenter", "routes-alt-line", () => {
        state.map.getCanvas().style.cursor = "pointer";
      });
      state.map.on("mouseleave", "routes-alt-line", () => {
        state.map.getCanvas().style.cursor = state.pickTarget ? "crosshair" : "";
      });
    }
  }

  // =========================================================================
  // Photon Geocoding (Tìm kiếm & Tra ngược địa chỉ)
  // =========================================================================
  async function searchPhoton(query, signal) {
    const params = new URLSearchParams({
      q: query,
      limit: "7",
      lat: String(HANOI_CENTER[1]),
      lon: String(HANOI_CENTER[0]),
    });
    const res = await fetch(`${API.geocode}?${params.toString()}`, { signal });
    if (!res.ok) throw new Error(`Photon HTTP ${res.status}`);
    const data = await res.json();
    return (data.features || []).map(formatPhotonFeature);
  }

  async function reversePhoton(lon, lat) {
    const params = new URLSearchParams({
      lon: String(lon),
      lat: String(lat),
    });
    const res = await fetch(`${API.reverse}?${params.toString()}`);
    if (!res.ok) throw new Error(`Photon HTTP ${res.status}`);
    const data = await res.json();
    if (data.features && data.features.length > 0) {
      return formatPhotonFeature(data.features[0]);
    }
    return {
      lon,
      lat,
      name: "Vị trí đã chọn",
      address: `${lat.toFixed(5)}, ${lon.toFixed(5)}`,
      category: "tọa độ",
      label: `${lat.toFixed(5)}, ${lon.toFixed(5)}`,
    };
  }

  function attachAutocomplete(inputEl, listEl, onSelect) {
    let timer = null;
    let controller = null;

    function hide() {
      listEl.classList.add("hidden");
      listEl.innerHTML = "";
    }

    inputEl.addEventListener("input", () => {
      const q = inputEl.value.trim();
      if (inputEl === el.searchInput) {
        el.searchClear.classList.toggle("hidden", q.length === 0);
      }

      clearTimeout(timer);
      if (controller) controller.abort();

      if (q.length < 2) {
        hide();
        return;
      }

      timer = setTimeout(async () => {
        controller = new AbortController();
        listEl.innerHTML = `<li class="sug-empty">Đang tìm kiếm...</li>`;
        listEl.classList.remove("hidden");

        try {
          const items = await searchPhoton(q, controller.signal);
          if (items.length === 0) {
            listEl.innerHTML = `<li class="sug-empty">Không tìm thấy địa chỉ phù hợp</li>`;
            return;
          }

          listEl.innerHTML = items
            .map(
              (item, idx) => `
              <li data-idx="${idx}" role="option">
                <span class="sug-title">${escapeHtml(item.name)}</span>
                <span class="sug-sub">${escapeHtml(item.address)}</span>
              </li>`
            )
            .join("");

          listEl.querySelectorAll("li[data-idx]").forEach((li) => {
            li.addEventListener("mousedown", (evt) => {
              evt.preventDefault();
              const chosen = items[Number(li.dataset.idx)];
              hide();
              onSelect(chosen);
            });
          });
        } catch (err) {
          if (err.name === "AbortError") return;
          listEl.innerHTML = `<li class="sug-empty">Photon chưa sẵn sàng (${escapeHtml(err.message)})</li>`;
        }
      }, 260);
    });

    inputEl.addEventListener("blur", () => {
      setTimeout(hide, 150);
    });

    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const first = listEl.querySelector("li[data-idx]");
        if (first) {
          e.preventDefault();
          first.dispatchEvent(new MouseEvent("mousedown"));
        }
      } else if (e.key === "Escape") {
        hide();
      }
    });
  }

  // =========================================================================
  // Hiển thị địa điểm & Xử lý Click bản đồ (Reverse Geocoding / Pick Mode)
  // =========================================================================
  function showSelectedPlace(place, fly = true) {
    state.selectedPlace = place;
    el.searchInput.value = place.name;
    el.searchClear.classList.remove("hidden");

    el.placeName.textContent = place.name;
    el.placeAddress.textContent = place.address;
    el.placeBadge.textContent = place.category;
    el.placeCoords.textContent = `Tọa độ: ${place.lat.toFixed(6)}, ${place.lon.toFixed(6)}`;
    el.placeCard.classList.remove("hidden");

    if (state.markers.search) state.markers.search.remove();
    if (state.map) {
      state.markers.search = new maplibregl.Marker({ element: createPinElement("search", "★") })
        .setLngLat([place.lon, place.lat])
        .addTo(state.map);

      if (fly) {
        state.map.flyTo({ center: [place.lon, place.lat], zoom: Math.max(state.map.getZoom(), 15), speed: 1.4 });
      }
    }
  }

  async function handleMapClick(e) {
    // Bỏ qua nếu click trúng tuyến thay thế
    if (state.map.getLayer("routes-alt-line")) {
      const hit = state.map.queryRenderedFeatures(e.point, { layers: ["routes-alt-line"] });
      if (hit.length > 0) return;
    }

    const { lng, lat } = e.lngLat;

    // Nếu đang ở chế độ chọn điểm đi / điểm đến
    if (state.pickTarget) {
      const target = state.pickTarget;
      stopPickMode();

      let place;
      try {
        place = await reversePhoton(lng, lat);
      } catch {
        place = {
          lon: lng,
          lat,
          name: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          address: "Điểm chọn trên bản đồ",
          label: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        };
      }

      if (target === "origin") setOrigin(place);
      else setDestination(place);

      if (state.origin && state.dest) calculateRoute();
      return;
    }

    // Chế độ mặc định: Reverse Geocoding qua Photon và hiện Popup
    if (state.activePopup) state.activePopup.remove();

    const popup = new maplibregl.Popup({ closeOnClick: true, maxWidth: "300px" })
      .setLngLat([lng, lat])
      .setHTML(`<div class="popup-box"><div class="popup-sub">Đang tra địa chỉ...</div></div>`)
      .addTo(state.map);
    state.activePopup = popup;

    let place;
    try {
      place = await reversePhoton(lng, lat);
    } catch {
      place = {
        lon: lng,
        lat,
        name: "Vị trí đã chọn",
        address: "Photon chưa sẵn sàng — dùng tọa độ trực tiếp",
        label: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      };
    }

    const container = document.createElement("div");
    container.className = "popup-box";
    container.innerHTML = `
      <div class="popup-title">${escapeHtml(place.name)}</div>
      <div class="popup-sub">${escapeHtml(place.address)}</div>
      <div class="popup-coords">${lat.toFixed(6)}, ${lng.toFixed(6)}</div>
      <div class="popup-actions">
        <button type="button" data-action="origin">🟢 Đi từ đây</button>
        <button type="button" data-action="dest">🔴 Đi đến đây</button>
      </div>
    `;

    container.querySelector('[data-action="origin"]').addEventListener("click", () => {
      popup.remove();
      switchTab("route");
      setOrigin(place);
      if (state.dest) calculateRoute();
    });

    container.querySelector('[data-action="dest"]').addEventListener("click", () => {
      popup.remove();
      switchTab("route");
      setDestination(place);
      if (state.origin) calculateRoute();
    });

    popup.setDOMContent(container);
  }

  function startPickMode(target) {
    state.pickTarget = target;
    el.pickBannerText.textContent =
      target === "origin"
        ? "Nhấp lên bản đồ để chọn ĐIỂM ĐI (A)"
        : "Nhấp lên bản đồ để chọn ĐIỂM ĐẾN (B)";
    el.pickBanner.classList.remove("hidden");
    if (state.map) state.map.getCanvas().style.cursor = "crosshair";
  }

  function stopPickMode() {
    state.pickTarget = null;
    el.pickBanner.classList.add("hidden");
    if (state.map) state.map.getCanvas().style.cursor = "";
  }

  // =========================================================================
  // OSRM Routing & Chỉ dẫn rẽ tiếng Việt (Turn-by-Turn)
  // =========================================================================
  function setOrigin(place) {
    state.origin = { lon: place.lon, lat: place.lat, label: place.label || place.name };
    el.originInput.value = state.origin.label;

    if (state.markers.origin) state.markers.origin.remove();
    if (state.map) {
      state.markers.origin = new maplibregl.Marker({ element: createPinElement("origin", "A") })
        .setLngLat([place.lon, place.lat])
        .addTo(state.map);
    }
  }

  function setDestination(place) {
    state.dest = { lon: place.lon, lat: place.lat, label: place.label || place.name };
    el.destInput.value = state.dest.label;

    if (state.markers.dest) state.markers.dest.remove();
    if (state.map) {
      state.markers.dest = new maplibregl.Marker({ element: createPinElement("dest", "B") })
        .setLngLat([place.lon, place.lat])
        .addTo(state.map);
    }
  }

  function clearRoute() {
    state.origin = null;
    state.dest = null;
    state.routes = [];
    state.selectedRouteIndex = 0;

    el.originInput.value = "";
    el.destInput.value = "";
    el.routeMessage.classList.add("hidden");
    el.routeAlternatives.classList.add("hidden");
    el.routeAlternatives.innerHTML = "";
    el.stepsContainer.classList.add("hidden");
    el.stepsList.innerHTML = "";

    if (state.markers.origin) {
      state.markers.origin.remove();
      state.markers.origin = null;
    }
    if (state.markers.dest) {
      state.markers.dest.remove();
      state.markers.dest = null;
    }

    if (state.map && state.map.getSource("routes-source")) {
      state.map.getSource("routes-source").setData({ type: "FeatureCollection", features: [] });
    }
  }

  function showRouteMessage(text, isInfo = false) {
    el.routeMessage.textContent = text;
    el.routeMessage.classList.toggle("info", isInfo);
    el.routeMessage.classList.remove("hidden");
  }

  async function calculateRoute() {
    if (!state.origin || !state.dest) {
      showRouteMessage("Vui lòng chọn đầy đủ cả Điểm đi (A) và Điểm đến (B).");
      return;
    }

    showRouteMessage("Đang tính toán đường đi qua OSRM cục bộ...", true);

    const baseUrl = state.mode === "car" ? API.routeCar : API.routeFoot;
    const coords = `${state.origin.lon},${state.origin.lat};${state.dest.lon},${state.dest.lat}`;
    const url = `${baseUrl}/${coords}?overview=full&geometries=geojson&steps=true&alternatives=true`;

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
      const data = await res.json();

      if (data.code !== "Ok" || !data.routes || data.routes.length === 0) {
        showRouteMessage("Không tìm thấy đường đi giữa hai điểm này trong phạm vi bản đồ.");
        return;
      }

      el.routeMessage.classList.add("hidden");
      state.routes = data.routes;
      state.selectedRouteIndex = 0;

      renderRouteAlternatives();
      renderRoutesOnMap();
      renderTurnByTurnSteps(state.routes[0]);
      fitMapToRoute(state.routes[0]);
    } catch (err) {
      showRouteMessage(
        `Không thể kết nối OSRM (${err.message}). Hãy kiểm tra container osrm-${state.mode}.`
      );
    }
  }

  function selectRouteAlternative(index) {
    if (index < 0 || index >= state.routes.length) return;
    state.selectedRouteIndex = index;
    renderRouteAlternatives();
    renderRoutesOnMap();
    renderTurnByTurnSteps(state.routes[index]);
  }

  function renderRouteAlternatives() {
    const modeLabel = state.mode === "car" ? "Ô tô / Xe máy" : "Đi bộ";
    el.routeAlternatives.innerHTML = state.routes
      .map((route, idx) => {
        const isSel = idx === state.selectedRouteIndex;
        const summary = route.legs && route.legs[0] && route.legs[0].summary
          ? `Qua ${route.legs[0].summary}`
          : `Tuyến đường #${idx + 1}`;
        return `
          <div class="alt-card ${isSel ? "selected" : ""}" data-route-idx="${idx}">
            <div>
              <div class="alt-label">${idx === 0 ? "Tuyến tối ưu" : `Phương án ${idx + 1}`} • ${escapeHtml(modeLabel)}</div>
              <div class="alt-distance">${escapeHtml(summary)}</div>
            </div>
            <div style="text-align: right;">
              <div class="alt-duration">${escapeHtml(formatDuration(route.duration))}</div>
              <div class="alt-distance">${escapeHtml(formatDistance(route.distance))}</div>
            </div>
          </div>`;
      })
      .join("");

    el.routeAlternatives.classList.remove("hidden");
    el.routeAlternatives.querySelectorAll(".alt-card").forEach((card) => {
      card.addEventListener("click", () => selectRouteAlternative(Number(card.dataset.routeIdx)));
    });
  }

  function renderRoutesOnMap() {
    if (!state.map || !state.map.getSource("routes-source")) return;

    const features = state.routes.map((route, idx) => ({
      type: "Feature",
      properties: {
        routeIndex: idx,
        selected: idx === state.selectedRouteIndex,
      },
      geometry: route.geometry,
    }));

    state.map.getSource("routes-source").setData({
      type: "FeatureCollection",
      features,
    });
  }

  function fitMapToRoute(route) {
    if (!state.map || !route || !route.geometry || !route.geometry.coordinates.length) return;
    const bounds = new maplibregl.LngLatBounds();
    route.geometry.coordinates.forEach((coord) => bounds.extend(coord));

    const isMobile = window.innerWidth <= 720;
    state.map.fitBounds(bounds, {
      padding: {
        top: 70,
        right: 60,
        bottom: 60,
        left: isMobile ? 40 : 430,
      },
      maxZoom: 16,
      duration: 700,
    });
  }

  function translateManeuver(step) {
    const m = step.maneuver || {};
    const type = m.type || "";
    const mod = m.modifier || "";
    const road = step.name ? `<strong>${escapeHtml(step.name)}</strong>` : "đường tiếp theo";

    const modText = {
      "sharp right": "rẽ ngoặt sang phải",
      right: "rẽ phải",
      "slight right": "chếch sang phải",
      straight: "đi thẳng",
      "slight left": "chếch sang trái",
      left: "rẽ trái",
      "sharp left": "rẽ ngoặt sang trái",
      uturn: "quay đầu",
    };

    const modIcon = {
      "sharp right": "↱",
      right: "↱",
      "slight right": "↗",
      straight: "↑",
      "slight left": "↖",
      left: "↰",
      "sharp left": "↰",
      uturn: "↺",
    };

    if (type === "depart") {
      return {
        icon: "🚩",
        html: step.name ? `Xuất phát trên ${road}` : "Xuất phát theo lộ trình",
      };
    }

    if (type === "arrive") {
      return { icon: "🏁", html: "Đến điểm đích" };
    }

    if (type === "roundabout" || type === "rotary") {
      const exitStr = m.exit ? `ra lối thứ ${m.exit}` : "đi qua vòng xuyến";
      return {
        icon: "🔄",
        html: `Đi vào vòng xuyến, ${exitStr}${step.name ? ` vào ${road}` : ""}`,
      };
    }

    if (type === "merge") {
      return { icon: "⇄", html: `Nhập làn ${modText[mod] || ""} vào ${road}` };
    }

    if (type === "fork") {
      return { icon: modIcon[mod] || "⑂", html: `Tại ngã ba, ${modText[mod] || "đi tiếp"} theo ${road}` };
    }

    if (type === "new name" || type === "continue") {
      return { icon: "↑", html: `Tiếp tục đi thẳng vào ${road}` };
    }

    if (type === "end of road") {
      return { icon: modIcon[mod] || "↱", html: `Cuối đường, ${modText[mod] || "rẽ"} vào ${road}` };
    }

    const action = modText[mod] || "đi tiếp";
    const capAction = action.charAt(0).toUpperCase() + action.slice(1);
    return {
      icon: modIcon[mod] || "↑",
      html: step.name ? `${capAction} vào ${road}` : capAction,
    };
  }

  function renderTurnByTurnSteps(route) {
    const steps = (route.legs || []).flatMap((leg) => leg.steps || []);
    el.stepsList.innerHTML = steps
      .map((step, idx) => {
        const { icon, html } = translateManeuver(step);
        const meta =
          step.distance > 0
            ? `${formatDistance(step.distance)} • ${formatDuration(step.duration)}`
            : "Kết thúc hành trình";
        return `
          <li class="step-item" data-step-idx="${idx}">
            <div class="step-icon">${icon}</div>
            <div class="step-body">
              <div class="step-text">${html}</div>
              <div class="step-meta">${escapeHtml(meta)}</div>
            </div>
          </li>`;
      })
      .join("");

    el.stepsContainer.classList.remove("hidden");

    el.stepsList.querySelectorAll(".step-item").forEach((li) => {
      li.addEventListener("click", () => {
        const step = steps[Number(li.dataset.stepIdx)];
        if (!step || !step.maneuver || !step.maneuver.location || !state.map) return;
        const [lon, lat] = step.maneuver.location;
        const { html } = translateManeuver(step);

        state.map.flyTo({ center: [lon, lat], zoom: 16.5, speed: 1.5 });
        if (state.activePopup) state.activePopup.remove();
        state.activePopup = new maplibregl.Popup({ closeOnClick: true })
          .setLngLat([lon, lat])
          .setHTML(`<div class="popup-box"><div class="popup-title">${html}</div><div class="popup-sub">${escapeHtml(formatDistance(step.distance))}</div></div>`)
          .addTo(state.map);
      });
    });
  }

  // =========================================================================
  // Kiểm tra sức khỏe các container Docker cục bộ
  // =========================================================================
  function setStatus(elem, status, title) {
    elem.classList.remove("ok", "err", "wait");
    elem.classList.add(status);
    elem.title = title;
  }

  async function checkServiceHealth() {
    const checks = [
      {
        el: el.stTiles,
        url: `${API.tilesBase}/styles.json`,
        name: "TileServer GL",
      },
      {
        el: el.stPhoton,
        url: `${API.geocode}?q=Hanoi&limit=1`,
        name: "Photon Geocoder",
      },
      {
        el: el.stCar,
        url: `${API.nearestCar}/${HANOI_CENTER[0]},${HANOI_CENTER[1]}`,
        name: "OSRM Car",
      },
      {
        el: el.stFoot,
        url: `${API.nearestFoot}/${HANOI_CENTER[0]},${HANOI_CENTER[1]}`,
        name: "OSRM Foot",
      },
    ];

    await Promise.all(
      checks.map(async (c) => {
        setStatus(c.el, "wait", `${c.name}: đang kiểm tra...`);
        try {
          const res = await fetch(c.url, { cache: "no-store" });
          if (res.ok) {
            setStatus(c.el, "ok", `${c.name}: đang hoạt động`);
          } else {
            setStatus(c.el, "err", `${c.name}: phản hồi HTTP ${res.status}`);
          }
        } catch {
          setStatus(c.el, "err", `${c.name}: chưa kết nối được`);
        }
      })
    );
  }

  // =========================================================================
  // Chuyển Tab & Gắn sự kiện UI
  // =========================================================================
  function switchTab(tab) {
    const isSearch = tab === "search";
    el.tabSearch.classList.toggle("active", isSearch);
    el.tabSearch.setAttribute("aria-selected", String(isSearch));
    el.tabRoute.classList.toggle("active", !isSearch);
    el.tabRoute.setAttribute("aria-selected", String(!isSearch));
    el.panelSearch.classList.toggle("hidden", !isSearch);
    el.panelRoute.classList.toggle("hidden", isSearch);
  }

  function bindEvents() {
    el.tabSearch.addEventListener("click", () => switchTab("search"));
    el.tabRoute.addEventListener("click", () => switchTab("route"));

    el.sidebarToggle.addEventListener("click", () => {
      el.sidebar.classList.remove("collapsed");
    });

    el.sidebarCollapse.addEventListener("click", () => {
      el.sidebar.classList.add("collapsed");
    });

    // Autocomplete cho 3 ô nhập
    attachAutocomplete(el.searchInput, el.searchResults, (place) => showSelectedPlace(place, true));
    attachAutocomplete(el.originInput, el.originResults, (place) => {
      setOrigin(place);
      if (state.dest) calculateRoute();
    });
    attachAutocomplete(el.destInput, el.destResults, (place) => {
      setDestination(place);
      if (state.origin) calculateRoute();
    });

    el.searchClear.addEventListener("click", () => {
      el.searchInput.value = "";
      el.searchClear.classList.add("hidden");
      el.placeCard.classList.add("hidden");
      if (state.markers.search) {
        state.markers.search.remove();
        state.markers.search = null;
      }
      el.searchInput.focus();
    });

    // Nút địa điểm mẫu tại Hà Nội
    el.quickPlaces.querySelectorAll(".chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        showSelectedPlace(
          {
            name: chip.dataset.name,
            address: "Hà Nội, Việt Nam",
            category: "gợi ý",
            lat: Number(chip.dataset.lat),
            lon: Number(chip.dataset.lon),
            label: chip.dataset.name,
          },
          true
        );
      });
    });

    el.placeSetOrigin.addEventListener("click", () => {
      if (!state.selectedPlace) return;
      switchTab("route");
      setOrigin(state.selectedPlace);
      if (state.dest) calculateRoute();
    });

    el.placeSetDest.addEventListener("click", () => {
      if (!state.selectedPlace) return;
      switchTab("route");
      setDestination(state.selectedPlace);
      if (state.origin) calculateRoute();
    });

    // Đổi phương tiện
    [el.modeCar, el.modeFoot].forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.mode;
        el.modeCar.classList.toggle("active", state.mode === "car");
        el.modeFoot.classList.toggle("active", state.mode === "foot");
        if (state.origin && state.dest) calculateRoute();
      });
    });

    el.pickOriginBtn.addEventListener("click", () => startPickMode("origin"));
    el.pickDestBtn.addEventListener("click", () => startPickMode("dest"));
    el.pickCancelBtn.addEventListener("click", stopPickMode);

    el.calcRouteBtn.addEventListener("click", calculateRoute);
    el.clearRouteBtn.addEventListener("click", clearRoute);

    el.swapRouteBtn.addEventListener("click", () => {
      const prevOrigin = state.origin;
      const prevDest = state.dest;
      if (!prevOrigin && !prevDest) return;
      if (prevDest) setOrigin(prevDest);
      else {
        state.origin = null;
        el.originInput.value = "";
        if (state.markers.origin) {
          state.markers.origin.remove();
          state.markers.origin = null;
        }
      }
      if (prevOrigin) setDestination(prevOrigin);
      else {
        state.dest = null;
        el.destInput.value = "";
        if (state.markers.dest) {
          state.markers.dest.remove();
          state.markers.dest = null;
        }
      }
      if (state.origin && state.dest) calculateRoute();
    });

    // Lộ trình mẫu tại Hà Nội
    el.demoRouteBtn.addEventListener("click", () => {
      setOrigin({ lon: 105.852224, lat: 21.028511, label: "Hồ Hoàn Kiếm, Hà Nội" });
      setDestination({ lon: 105.83469, lat: 21.03678, label: "Lăng Chủ tịch Hồ Chí Minh" });
      calculateRoute();
    });

    el.retryMapBtn.addEventListener("click", () => {
      initMap();
      checkServiceHealth();
    });

    el.stRefresh.addEventListener("click", checkServiceHealth);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        stopPickMode();
        if (state.activePopup) state.activePopup.remove();
      }
    });
  }

  // Khởi động ứng dụng
  bindEvents();
  initMap();
  checkServiceHealth();
  setInterval(checkServiceHealth, 30000);
})();
