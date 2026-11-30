(() => {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(any-pointer: fine)");

  function start() {
    if (reducedMotion.matches) return;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, {
      position: "fixed", inset: "0", width: "100%", height: "100%",
      pointerEvents: "none", zIndex: "20"
    });
    document.body.append(canvas);

    const ink = getComputedStyle(document.documentElement)
      .getPropertyValue("--brand-accent").trim() || "#c6ff53";
    const points = [];
    let width, height, frame;

    function resize() {
      const scale = Math.min(devicePixelRatio || 1, 2);
      width = innerWidth;
      height = innerHeight;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }

    function mark(event) {
      if (event.pointerType === "touch") return;
      const previous = points.at(-1);
      if (previous && Math.hypot(previous.x - event.clientX, previous.y - event.clientY) < 14) return;
      points.push({ x: event.clientX, y: event.clientY, time: performance.now() });
      if (points.length > 26) points.shift();
    }

    function draw(now) {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = ink;
      ctx.globalAlpha = .025;
      for (let y = 0; y < height; y += 8) ctx.fillRect(0, y, width, 1);
      const scan = (now / 24) % (height + 24) - 12;
      ctx.globalAlpha = .095;
      ctx.fillRect(0, scan, width, 1);
      ctx.globalAlpha = .035;
      ctx.fillRect(0, scan - 5, width, 5);

      while (points.length && now - points[0].time > 440) points.shift();
      ctx.font = "10px ui-monospace, monospace";
      for (const [index, point] of points.entries()) {
        ctx.globalAlpha = .4 * Math.max(0, 1 - (now - point.time) / 440);
        ctx.fillText(["+", "0", "1", "·"][index % 4], point.x + 8, point.y + 10);
      }
      frame = requestAnimationFrame(draw);
    }

    const seen = new WeakSet();
    const selector = "main h1, main h2, main h3, main pre, main section > div:first-child.border-b > .label:first-child";
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const node = entry.target;
        reveal.unobserve(node);
        seen.add(node);
        const code = node.tagName === "PRE";
        const count = Math.min(44, Math.max(10, node.textContent.trim().length));
        node.animate([
          { clipPath: code ? "inset(0 0 100% 0)" : "inset(0 100% 0 0)", opacity: .32 },
          { clipPath: "inset(0 0 0 0)", opacity: 1 }
        ], { duration: code ? 390 : 290, easing: "steps(" + count + ", end)" });
      }
    }, { rootMargin: "0px 0px -12px 0px" });

    function watch() {
      for (const node of document.querySelectorAll(selector)) {
        if (!seen.has(node)) reveal.observe(node);
      }
    }

    const changes = new MutationObserver(watch);
    const main = document.querySelector("main");
    if (main) changes.observe(main, { childList: true, subtree: true });
    watch();
    resize();
    addEventListener("resize", resize);
    if (finePointer.matches) addEventListener("pointermove", mark, { passive: true });
    frame = requestAnimationFrame(draw);

    reducedMotion.addEventListener("change", () => {
      cancelAnimationFrame(frame);
      reveal.disconnect();
      changes.disconnect();
      removeEventListener("resize", resize);
      removeEventListener("pointermove", mark);
      canvas.remove();
    }, { once: true });
  }

  if (document.readyState === "complete") start();
  else addEventListener("load", start, { once: true });
})();
