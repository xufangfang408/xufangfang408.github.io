(function () {
  'use strict';

  if (typeof module === 'object' && module.exports) {
    module.exports = { locationsFor };
    return;
  }

  const section = document.getElementById('visitors');
  if (!section) return;

  const label = section.querySelector('[data-visitor-place]');
  const number = new Intl.NumberFormat('en');
  const countries = new Intl.DisplayNames('en', { type: 'region' });
  const timestamp = new Intl.DateTimeFormat('en', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  });

  function regionLabel({ country, name }) {
    return `${name}, ${countries.of(country)}`;
  }

  function formatVisits(count) {
    return `${number.format(count)} ${count === 1 ? 'visit' : 'visits'}`;
  }

  function locationsFor(data) {
    // Older snapshots also contain country totals. Only subdivisions belong
    // in the regional count and list, even if a label has no map coordinates.
    const places = (data.regions || []).filter(({ name, count }) =>
      name?.trim() && !/^\(?unknown\)?$/i.test(name.trim()) && Number.isSafeInteger(count) && count > 0);
    const markers = places.filter(({ coordinates }) => coordinates);
    const visits = places.reduce((sum, place) => sum + place.count, 0);
    return { places, markers, visits };
  }

  function renderSummary({ months, days, updatedAt }, { places, visits }) {
    const period = section.querySelector('[data-visitor-period]');
    const summary = document.createElement('span');
    const count = document.createElement('strong');
    count.textContent = formatVisits(visits);
    summary.append(count);
    if (places.length) summary.append(` across ${number.format(places.length)} ${places.length === 1 ? 'region' : 'regions'}`);
    else summary.append(' with region data');
    if (months) summary.append(` in the last ${months} months`);
    else if (days) summary.append(` in the last ${days} days`);
    period.replaceChildren(summary);
    if (Number.isFinite(Date.parse(updatedAt))) {
      const updated = document.createElement('time');
      updated.dateTime = updatedAt;
      updated.textContent = `Updated ${timestamp.format(new Date(updatedAt))}`;
      period.append(updated);
    }
    period.hidden = false;

    const list = section.querySelector('[data-visitor-regions]');
    list.replaceChildren();
    for (const region of places) {
      const item = document.createElement('li');
      const place = document.createElement('span');
      const count = document.createElement('span');
      place.textContent = regionLabel(region);
      count.textContent = number.format(region.count);
      item.append(place, count);
      list.append(item);
    }
    list.parentElement.hidden = !places.length;
  }

  function createMap(map) {
    const canvas = section.querySelector('canvas');
    const context = canvas.getContext('2d');
    if (!context) return;
    const frame = canvas.parentElement;
    const controls = frame.querySelector('.visitor-map-controls');
    const zoomIn = controls.querySelector('[data-visitor-zoom="in"]');
    const zoomOut = controls.querySelector('[data-visitor-zoom="out"]');
    let zoom = 1;
    let left = 0;
    let top = 0;
    let drag;
    let dragged = false;
    let markers = [];
    let scalePeak = 25;
    let labelDefault = 'Visits by region';

    canvas.width = map.width;
    canvas.height = map.height;
    const polygons = map.countries.map(([, rings]) => {
      const path = new Path2D();
      for (const points of rings) {
        path.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) path.lineTo(points[i], points[i + 1]);
        path.closePath();
      }
      return path;
    });

    function mapUnitsPerPixel() {
      return map.width / (canvas.clientWidth || map.width);
    }

    function radius(count, unitsPerPixel) {
      const minRadius = 3;
      const maxRadius = Math.max(minRadius, Math.min(10, canvas.clientWidth * 0.018));
      const share = (count - 1) / (scalePeak - 1);
      return Math.sqrt(minRadius ** 2 + (maxRadius ** 2 - minRadius ** 2) * share) * unitsPerPixel;
    }

    function paint() {
      const styles = getComputedStyle(section);
      const unitsPerPixel = mapUnitsPerPixel();
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = styles.getPropertyValue('--map-land').trim();
      context.strokeStyle = styles.getPropertyValue('--map-border').trim();
      context.save();
      context.scale(zoom, zoom);
      context.translate(-left, -top);
      context.lineWidth = 0.7 * unitsPerPixel / zoom;
      for (const path of polygons) {
        context.fill(path, 'evenodd');
        context.stroke(path);
      }
      context.restore();

      context.fillStyle = styles.getPropertyValue('--map-marker').trim();
      context.strokeStyle = styles.getPropertyValue('--map-marker-outline').trim();
      context.lineWidth = unitsPerPixel;
      for (const { x, y, count } of markers) {
        context.beginPath();
        context.arc((x - left) * zoom, (y - top) * zoom, radius(count, unitsPerPixel), 0, 2 * Math.PI);
        context.fill();
        context.stroke();
      }
    }

    new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
    canvas.setAttribute('aria-label', 'World map of visits by region. When zoomed, use the arrow keys to pan.');
    new ResizeObserver(paint).observe(canvas);

    function moveView(x, y) {
      left = Math.min(map.width * (1 - 1 / zoom), Math.max(0, x));
      top = Math.min(map.height * (1 - 1 / zoom), Math.max(0, y));
      label.textContent = labelDefault;
      paint();
    }

    function changeZoom(nextZoom) {
      const shift = (1 / zoom - 1 / nextZoom) / 2;
      zoom = nextZoom;
      zoomIn.disabled = zoom === 8;
      zoomOut.disabled = zoom === 1;
      frame.toggleAttribute('data-zoomed', zoom > 1);
      moveView(left + map.width * shift, top + map.height * shift);
    }

    function showPlace(event) {
      const bounds = canvas.getBoundingClientRect();
      const unitsPerPixel = mapUnitsPerPixel();
      const x = (event.clientX - bounds.left) * unitsPerPixel;
      const y = (event.clientY - bounds.top) * unitsPerPixel;
      let nearest;
      let nearestDistance = Infinity;
      for (const marker of markers) {
        const distance = Math.hypot(x - (marker.x - left) * zoom, y - (marker.y - top) * zoom);
        const hitRadius = Math.max(radius(marker.count, unitsPerPixel), 7 * unitsPerPixel);
        if (distance <= hitRadius && distance < nearestDistance) {
          nearest = marker;
          nearestDistance = distance;
        }
      }
      label.textContent = nearest
        ? `${regionLabel(nearest)} · ${formatVisits(nearest.count)}`
        : labelDefault;
    }
    zoomIn.addEventListener('click', () => changeZoom(zoom * 2));
    zoomOut.addEventListener('click', () => changeZoom(zoom / 2));
    canvas.addEventListener('keydown', event => {
      const direction = {
        ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]
      }[event.key];
      if (zoom === 1 || !direction) return;
      event.preventDefault();
      const step = 40 * mapUnitsPerPixel() / zoom;
      moveView(left + direction[0] * step, top + direction[1] * step);
    });
    canvas.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      dragged = false;
      if (zoom === 1) return;
      drag = { x: event.clientX, y: event.clientY, left, top };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (!event.isPrimary) return;
      if (drag) {
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        dragged ||= Math.hypot(dx, dy) > 4;
        if (dragged) {
          const scale = mapUnitsPerPixel() / zoom;
          moveView(drag.left - dx * scale, drag.top - dy * scale);
        }
      } else if (event.pointerType !== 'touch') showPlace(event);
    });
    canvas.addEventListener('lostpointercapture', () => { drag = undefined; });
    canvas.addEventListener('click', event => { if (!dragged) showPlace(event); });
    canvas.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') label.textContent = labelDefault; });

    // Refresh the points in place so the zoom, pan and listeners survive.
    return function update(points, emptyMessage) {
      markers = points.map(point => {
        const [longitude, latitude] = point.coordinates;
        return {
          ...point,
          x: (longitude + 180) / 360 * map.width,
          y: (84 - latitude) / 150 * map.height
        };
      }).sort((a, b) => b.count - a.count);
      scalePeak = Math.max(25, markers[0]?.count || 0);
      labelDefault = markers.length ? 'Hover or tap a dot for details.' : emptyMessage;
      label.textContent = labelDefault;
      controls.hidden = !markers.length;
      canvas.tabIndex = markers.length ? 0 : -1;
      if (!markers.length && zoom > 1) changeZoom(1);
      else paint();
    };
  }

  async function json(url, options) {
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  }

  async function readStats() {
    const { visitorStats, visitorBackup } = section.dataset;
    try {
      return await json(visitorStats, { cache: 'no-store' });
    } catch {
      // Some networks block raw.githubusercontent.com. The public Contents
      // API serves the same branch without exposing a token to the browser.
      return json(visitorBackup, { cache: 'no-store', headers: { Accept: 'application/vnd.github.raw+json' } });
    }
  }

  let updateMap, current;
  async function refresh() {
    const [map, stats] = await Promise.allSettled([
      updateMap ? null : json(section.dataset.visitorMap),
      readStats()
    ]);
    if (map.value) updateMap = createMap(map.value);
    const data = stats.value;
    if (Array.isArray(data?.regions) &&
        (!current || Date.parse(data.updatedAt) > Date.parse(current.updatedAt))) {
      current = data;
    } else if (current && !map.value) {
      return; // Retain the last successful map on a failed or stale refresh.
    }
    const locations = locationsFor(current || {});
    if (current) renderSummary(current, locations);
    if (!updateMap) {
      label.textContent = 'The map is temporarily unavailable.';
    } else {
      let message = locations.places.length ? 'Map coordinates unavailable. See the list below.' : 'No regional visits recorded in this period.';
      if (!current) message = stats.reason?.message === '404'
        ? 'Visits will appear after the first update.'
        : 'Visitor statistics are temporarily unavailable.';
      updateMap(locations.markers, message);
    }
  }

  const interval = 5 * 60_000;
  let nearby = false;
  let loading = false;
  let nextCheck = 0;
  let timer;
  function schedule() {
    clearTimeout(timer);
    if (!nearby || document.hidden || loading) return;
    const wait = nextCheck - Date.now();
    if (wait > 0) {
      timer = setTimeout(schedule, wait);
      return;
    }
    loading = true;
    refresh().catch(() => {
      if (!current) label.textContent = 'Visitor statistics are temporarily unavailable.';
    }).finally(() => {
      nextCheck = Date.now() + interval;
      loading = false;
      schedule();
    });
  }

  const observer = new IntersectionObserver(entries => {
    nearby = entries[entries.length - 1].isIntersecting;
    schedule();
  }, { rootMargin: '250px' });
  observer.observe(section);
  document.addEventListener('visibilitychange', schedule);
})();
