/* ==========================================================================
   charts.js - draws the charts as SVG (no chart library needed)
   ========================================================================== */
const SVG_NS = "http://www.w3.org/2000/svg";

// Create one SVG element, set its attributes, and add it to a parent.
function svgEl(tag, attrs, parent, text) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  if (text != null) node.textContent = text;
  if (parent) parent.appendChild(node);
  return node;
}

// Start a fresh SVG that is exactly as wide as its box (so text stays readable).
function newSvg(box, width, height, label) {
  box.innerHTML = "";
  return svgEl("svg", { viewBox: `0 0 ${width} ${height}`, width: width, height: height, role: "img", "aria-label": label }, box);
}
function boxWidth(box) { return Math.max(280, Math.floor(box.getBoundingClientRect().width)); }

// ---------- tooltip shared by all charts ----------
const tip = document.getElementById("tip");
function showTip(html, event) {
  tip.innerHTML = html;
  tip.style.opacity = 1;
  const pad = 14, w = tip.offsetWidth, h = tip.offsetHeight;
  let x = event.clientX + pad, y = event.clientY + pad;
  if (x + w > innerWidth - 8) x = event.clientX - w - pad;
  if (y + h > innerHeight - 8) y = event.clientY - h - pad;
  tip.style.left = x + "px";
  tip.style.top = y + "px";
}
function hideTip() { tip.style.opacity = 0; }

// Horizontal bar with a 4px rounded end, square at the baseline.
function barPath(x, y, w, h) {
  const r = Math.min(4, w, h / 2);
  return `M${x},${y}h${w - r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${-(w - r)}z`;
}


// ---------- ABC (Pareto) chart ----------
// x axis: share of products, ranked from most to least valuable
// y axis: running share of annual value
function drawPareto(box, rows, money) {
  const ranked = rows.slice().sort(function (a, b) { return a.rank - b.rank; });
  const n = ranked.length;
  const W = boxWidth(box), H = 280, m = { t: 30, r: 14, b: 34, l: 44 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const svg = newSvg(box, W, H, "ABC analysis: running share of annual value as products are added, most valuable first");
  const x = function (count) { return m.l + (count / n) * iw; };
  const y = function (share) { return m.t + (1 - share) * ih; };

  // Shaded bands for class A, B and C
  const count = { A: 0, B: 0, C: 0 };
  ranked.forEach(function (r) { count[r.abc]++; });
  const bands = [["A", 0, count.A], ["B", count.A, count.A + count.B], ["C", count.A + count.B, n]];
  bands.forEach(function (b) {
    const cls = b[0], from = b[1], to = b[2];
    if (to <= from) return;
    const w = x(to) - x(from);
    svgEl("rect", { x: x(from), y: m.t, width: w, height: ih, class: "band band-" + cls }, svg);
    svgEl("text", { x: x(from) + w / 2, y: m.t - 10, "text-anchor": "middle", class: "strong" }, svg, w > 70 ? "Class " + cls : cls);
  });

  // Grid lines and axis labels
  [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(function (v) {
    svgEl("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), class: v === 0 ? "baseline" : "gridline" }, svg);
    svgEl("text", { x: m.l - 8, y: y(v) + 4, "text-anchor": "end", class: "tick" }, svg, Math.round(v * 100) + "%");
  });
  svgEl("line", { x1: m.l, x2: W - m.r, y1: y(0.95), y2: y(0.95), class: "refline" }, svg);
  [0, 0.25, 0.5, 0.75, 1].forEach(function (v) {
    svgEl("text", { x: m.l + v * iw, y: H - 14, "text-anchor": v === 0 ? "start" : v === 1 ? "end" : "middle", class: "tick" }, svg,
      Math.round(v * 100) + "%");
  });
  svgEl("text", { x: m.l + iw / 2, y: H - 1, "text-anchor": "middle", class: "tick" }, svg, "share of products, most valuable first");

  // The curve, with a dot for every product
  const points = [[x(0), y(0)]].concat(ranked.map(function (r, i) { return [x(i + 1), y(r.cumulativeShare)]; }));
  svgEl("polyline", { points: points.map(function (p) { return p.join(","); }).join(" "), class: "curve" }, svg);
  const dots = ranked.map(function (r, i) { return svgEl("circle", { cx: x(i + 1), cy: y(r.cumulativeShare), r: 3, class: "pt" }, svg); });

  // Hover: find the nearest product
  const cross = svgEl("line", { y1: m.t, y2: m.t + ih, class: "cross", visibility: "hidden" }, svg);
  const hit = svgEl("rect", { x: m.l, y: m.t, width: iw, height: ih, class: "hit" }, svg);
  let last = null;
  hit.addEventListener("mousemove", function (event) {
    const box2 = svg.getBoundingClientRect();
    const px = (event.clientX - box2.left) * (W / box2.width);
    const i = Math.max(0, Math.min(n - 1, Math.round((px - m.l) / iw * n) - 1));
    const r = ranked[i];
    if (last !== null) { dots[last].setAttribute("r", 3); dots[last].classList.remove("on"); }
    dots[i].setAttribute("r", 5.5); dots[i].classList.add("on"); last = i;
    cross.setAttribute("x1", x(i + 1)); cross.setAttribute("x2", x(i + 1)); cross.setAttribute("visibility", "visible");
    showTip("<b>#" + r.rank + " " + r.product + "</b>Class " + r.abc + " · " + r.category +
      "<br>Annual value " + money(r.annualValue) + "<br>Running total " + Math.round(r.cumulativeShare * 100) + "% of value", event);
  });
  hit.addEventListener("mouseleave", function () {
    hideTip(); cross.setAttribute("visibility", "hidden");
    if (last !== null) { dots[last].setAttribute("r", 3); dots[last].classList.remove("on"); }
  });
  return count;
}


// ---------- Stock health chart ----------
function drawStatusBars(box, summary, styles, money) {
  const list = STATUSES.map(function (s) { return { status: s, count: summary.byStatus[s].count, value: summary.byStatus[s].stockValue }; });
  const W = boxWidth(box), bh = 30, gap = 14;
  const compact = W < 440;                       // phones: shorter labels so the bars keep their room
  const left = compact ? 112 : 128, right = compact ? 84 : 128;
  const H = list.length * (bh + gap) - gap + 4;
  const svg = newSvg(box, W, H, "Number of products in each stock status");
  const max = Math.max(1, Math.max.apply(null, list.map(function (d) { return d.count; })));
  const iw = W - left - right;
  list.forEach(function (d, i) {
    const y = 2 + i * (bh + gap), st = styles[d.status];
    svgEl("circle", { cx: 11, cy: y + bh / 2, r: 10, fill: st.color, class: "bar-outline" }, svg);
    svgEl("text", { x: 11, y: y + bh / 2 + 4, "text-anchor": "middle", style: "fill:" + st.ink + ";font-size:11px;font-weight:800" }, svg, st.icon);
    svgEl("text", { x: 28, y: y + bh / 2 + 4, class: "val", style: "font-weight:600" }, svg, d.status);
    const w = d.count ? Math.max(3, d.count / max * iw) : 0;
    if (w) svgEl("path", { d: barPath(left, y, w, bh), fill: st.color, class: "bar-outline" }, svg);
    svgEl("text", { x: left + w + 8, y: y + bh / 2 + 4, class: "val" }, svg,
      d.count + (compact ? "" : d.count === 1 ? " product" : " products") + " · " + money(d.value));
    const hit = svgEl("rect", { x: 0, y: y - gap / 2, width: W, height: bh + gap, class: "hit" }, svg);
    hit.addEventListener("mousemove", function (event) {
      showTip("<b>" + d.status + "</b>" + d.count + " products<br>Stock value " + money(d.value) + "<br>" + st.meaning, event);
    });
    hit.addEventListener("mouseleave", hideTip);
  });
  svgEl("line", { x1: left, x2: left, y1: 0, y2: H, class: "baseline" }, svg);
}
