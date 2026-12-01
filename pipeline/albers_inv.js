// Inverse of d3.geoAlbersUsa (lower 48 part) at scale 1300, translate [487.5, 305]
const ALB = (() => {
  const rad = Math.PI / 180, p0 = 29.5 * rad, p1 = 45.5 * rad, sy0 = Math.sin(p0), n = (sy0 + Math.sin(p1)) / 2, c = 1 + sy0 * (2 * n - sy0), r0 = Math.sqrt(c) / n;
  const raw = (l, p) => { const r = Math.sqrt(c - 2 * n * Math.sin(p)) / n; return [r * Math.sin(l * n), r0 - r * Math.cos(l * n)]; };
  const k = 1300, tx = 487.5, ty = 305, [cx, cy] = raw(-0.6 * rad, 38.7 * rad), dx = tx - k * cx, dy = ty + k * cy;
  return {
    inv(x, y) {
      const X = (x - dx) / k, Y = (dy - y) / k, r0y = r0 - Y;
      let l = Math.atan2(X, Math.abs(r0y)) * Math.sign(r0y); if (r0y * n < 0) l -= Math.PI * Math.sign(X) * Math.sign(r0y);
      const lon = l / n / rad - 96, lat = Math.asin(Math.max(-1, Math.min(1, (c - (X * X + r0y * r0y) * n * n) / (2 * n)))) / rad;
      return [lon, lat];
    },
    fwd(lon, lat) { const [X, Y] = raw((lon + 96) * rad, lat * rad); return [X * k + dx, dy - Y * k]; }
  };
})();
if (typeof module !== 'undefined') module.exports = ALB;
