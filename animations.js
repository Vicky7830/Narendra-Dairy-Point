/**
 * Billing_Milk — एनिमेशन इंजन (हिंदी टूलटिप्स व चार्ट्स)
 */
window.MilkAnim = (() => {
  const activeCounters = new WeakMap();

  function animateCounter(el, targetValue, { prefix = "", suffix = "", decimals = 0, duration = 850 } = {}) {
    if (!el) return;
    if (activeCounters.has(el)) cancelAnimationFrame(activeCounters.get(el));

    const startValue = parseFloat(el.dataset.counter || "0") || 0;
    const startTime = performance.now();

    function frame(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (targetValue - startValue) * eased;

      const formatted = decimals > 0
        ? current.toFixed(decimals)
        : Math.round(current).toLocaleString("en-IN");

      el.textContent = `${prefix}${formatted}${suffix}`;

      if (progress < 1) {
        activeCounters.set(el, requestAnimationFrame(frame));
      } else {
        el.dataset.counter = String(targetValue);
      }
    }

    activeCounters.set(el, requestAnimationFrame(frame));
  }

  function renderSparkline(containerId, values, color) {
    const container = document.getElementById(containerId);
    if (!container || !values.length) return;
    const w = 220;
    const h = 32;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;

    const pts = values.map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 4 - ((v - min) / span) * (h - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    container.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
        <polyline class="spark-path" stroke="${color}" points="${pts.join(" ")}" />
      </svg>
    `;
  }

  function renderWeeklyChart(svgEl, tooltipEl, weeklyData, metric = "litres", lang = "hi") {
    if (!svgEl) return;
    const W = 680;
    const H = 250;
    const pad = { top: 18, right: 20, bottom: 32, left: 50 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;
    const dayLabels = MilkI18n.t(lang, "daysShort");
    const cowWord = lang === "en" ? "Cow" : "गाय";
    const bufWord = lang === "en" ? "Buffalo" : "भैंस";
    const totalWord = lang === "en" ? "Total" : "कुल";
    const amtWord = lang === "en" ? "Amount" : "राशि";

    const maxVal = metric === "litres"
      ? Math.max(...weeklyData.map(d => Math.max(d.cow, d.buffalo))) * 1.2
      : Math.max(...weeklyData.map(d => d.revenue)) * 1.15;

    let html = `
      <defs>
        <linearGradient id="cowGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
        <linearGradient id="bufGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3b82f6"/>
          <stop offset="100%" stop-color="#1d4ed8"/>
        </linearGradient>
        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#10b981"/>
          <stop offset="100%" stop-color="#059669"/>
        </linearGradient>
      </defs>
    `;

    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (plotH / 4) * i;
      const val = Math.round(maxVal * (1 - i / 4));
      const label = metric === "revenue" ? `₹${Math.round(val / 1000)}k` : `${val}`;
      html += `
        <line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="currentColor" stroke-opacity="0.08" />
        <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${label}</text>
      `;
    }

    const groupW = plotW / weeklyData.length;

    weeklyData.forEach((d, idx) => {
      const cx = pad.left + idx * groupW + groupW / 2;
      const delay = (idx * 0.07).toFixed(2);
      const dayLabel = (dayLabels && dayLabels[idx]) || d.day;

      if (metric === "litres") {
        const barW = 20;
        const cowH = (d.cow / maxVal) * plotH;
        const bufH = (d.buffalo / maxVal) * plotH;
        const cowY = pad.top + plotH - cowH;
        const bufY = pad.top + plotH - bufH;

        html += `
          <g class="bar-group" data-day="${dayLabel}" data-cow="${d.cow}" data-buf="${d.buffalo}" data-rev="${d.revenue}">
            <rect class="chart-bar" style="animation-delay:${delay}s" x="${cx - barW - 2}" y="${cowY}" width="${barW}" height="${cowH}" rx="6" fill="url(#cowGrad)" />
            <rect class="chart-bar" style="animation-delay:${(parseFloat(delay) + 0.05).toFixed(2)}s" x="${cx + 2}" y="${bufY}" width="${barW}" height="${bufH}" rx="6" fill="url(#bufGrad)" />
            <text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="12" font-weight="600" fill="#64748b">${dayLabel}</text>
          </g>
        `;
      } else {
        const barW = 32;
        const revH = (d.revenue / maxVal) * plotH;
        const revY = pad.top + plotH - revH;
        html += `
          <g class="bar-group" data-day="${dayLabel}" data-cow="${d.cow}" data-buf="${d.buffalo}" data-rev="${d.revenue}">
            <rect class="chart-bar" style="animation-delay:${delay}s" x="${cx - barW / 2}" y="${revY}" width="${barW}" height="${revH}" rx="8" fill="url(#revGrad)" />
            <text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="12" font-weight="600" fill="#64748b">${dayLabel}</text>
          </g>
        `;
      }
    });

    svgEl.innerHTML = html;

    svgEl.querySelectorAll(".bar-group").forEach(group => {
      group.addEventListener("mousemove", e => {
        const rect = svgEl.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const { day, cow, buf, rev } = group.dataset;
        tooltipEl.hidden = false;
        tooltipEl.style.left = `${x}px`;
        tooltipEl.style.top = `${y}px`;
        tooltipEl.innerHTML = `
          <strong>${day}</strong> · ${totalWord} ${Number(cow) + Number(buf)} KG<br/>
          🐄 ${cowWord}: ${cow} KG &nbsp;|&nbsp; 🐃 ${bufWord}: ${buf} KG<br/>
          💰 ${amtWord}: ₹${Number(rev).toLocaleString("en-IN")}
        `;
      });
      group.addEventListener("mouseleave", () => {
        tooltipEl.hidden = true;
      });
    });
  }

  function renderDonut(svgEl, legendEl, slices) {
    if (!svgEl || !legendEl) return;
    const total = slices.reduce((s, x) => s + x.value, 0) || 1;
    const r = 68;
    const c = 2 * Math.PI * r;
    let offset = 0;

    svgEl.innerHTML = "";
    legendEl.innerHTML = "";

    slices.forEach((slice, idx) => {
      const pct = slice.value / total;
      const dashLen = pct * c;

      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", "90");
      circle.setAttribute("cy", "90");
      circle.setAttribute("r", String(r));
      circle.setAttribute("class", "donut-segment");
      circle.setAttribute("stroke", slice.color);
      circle.setAttribute("stroke-dasharray", `${dashLen} ${c}`);
      circle.setAttribute("stroke-dashoffset", String(c));
      svgEl.appendChild(circle);

      const targetOffset = -offset;
      setTimeout(() => {
        circle.setAttribute("stroke-dashoffset", String(targetOffset));
      }, 60 + idx * 90);

      offset += dashLen;

      const row = document.createElement("div");
      row.className = "donut-legend-row";
      row.innerHTML = `
        <span class="donut-legend-left">
          <i class="swatch" style="background:${slice.color}"></i>
          <span>${slice.label}</span>
        </span>
        <strong>₹${slice.value.toLocaleString("en-IN")} (${Math.round(pct * 100)}%)</strong>
      `;
      legendEl.appendChild(row);
    });
  }

  function burstCelebration() {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#2563eb", "#38bdf8", "#10b981", "#f59e0b", "#ffffff"];
    const particles = Array.from({ length: 58 }, () => ({
      x: canvas.width * (0.35 + Math.random() * 0.3),
      y: canvas.height * 0.45,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.9) * 15,
      size: 4 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.25
    }));

    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;

      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.38;
        p.rot += p.vRot;
        p.alpha -= 0.016;
        if (p.alpha > 0) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
          ctx.restore();
        }
      });

      if (alive) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    requestAnimationFrame(tick);
  }

  function attachRipples() {
    document.addEventListener("click", e => {
      const btn = e.target.closest(".ripple-btn");
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const circle = document.createElement("span");
      circle.className = "ripple-circle";
      const size = Math.max(rect.width, rect.height);
      circle.style.width = circle.style.height = `${size}px`;
      circle.style.left = `${e.clientX - rect.left - size / 2}px`;
      circle.style.top = `${e.clientY - rect.top - size / 2}px`;
      btn.appendChild(circle);
      setTimeout(() => circle.remove(), 650);
    });
  }

  function toast(message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const icons = { success: "✅", warn: "⚠️", info: "🥛" };
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.innerHTML = `
      <span>${icons[type] || "🥛"}</span>
      <span style="font-size:0.86rem;font-weight:600;">${message}</span>
      <div class="toast-progress"></div>
    `;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateX(24px)";
      el.style.transition = "all 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  return {
    animateCounter,
    renderSparkline,
    renderWeeklyChart,
    renderDonut,
    burstCelebration,
    attachRipples,
    toast
  };
})();
