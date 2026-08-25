(() => {
  "use strict";

  /* ─── Config ──────────────────────────────── */
  const FRAME_COUNT  = 240;
  const FRAME_DIR    = "frames/Man_turning_head_slowly_1080p_202608202344_frames";
  const FRAME_PREFIX = "frame_";
  const FRAME_EXT    = ".webp";
  const PAD_LENGTH   = 6;           // frame_000001 -> 6 digits

  /* ─── DOM refs ────────────────────────────── */
  const canvas        = document.getElementById("frame-canvas");
  const ctx           = canvas.getContext("2d");
  const progressBar   = document.getElementById("progress-bar");
  const progressText  = document.getElementById("progress-text");
  const loadingScreen = document.getElementById("loading-screen");

  /* ─── State ───────────────────────────────── */
  const images         = new Array(FRAME_COUNT);
  let   loadedCount    = 0;
  let   displayPercent = 0;
  let   targetPercent  = 0;
  let   isReady        = false;
  let   lastDrawn      = -1;
  let   ticking        = false;

  /* ─── Helpers ─────────────────────────────── */

  /** Build path like "frames/.../frame_000001.webp" */
  function framePath(index) {
    const num = String(index + 1).padStart(PAD_LENGTH, "0");
    return `${FRAME_DIR}/${FRAME_PREFIX}${num}${FRAME_EXT}`;
  }

  /** Resize canvas backing store to match CSS size (retina-safe). */
  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const w   = window.innerWidth;
    const h   = window.innerHeight;

    canvas.width  = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (isReady && lastDrawn >= 0) {
      drawFrame(lastDrawn);
    }
  }

  /**
   * Draw a single frame on the canvas using "cover" fit.
   */
  function drawFrame(index) {
    const img = images[index];
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const cw = window.innerWidth;
    const ch = window.innerHeight;

    const imgRatio    = img.naturalWidth / img.naturalHeight;
    const canvasRatio = cw / ch;

    let drawW, drawH, offsetX, offsetY;

    if (canvasRatio > imgRatio) {
      drawW   = cw;
      drawH   = cw / imgRatio;
      offsetX = 0;
      offsetY = (ch - drawH) / 2;
    } else {
      drawH   = ch;
      drawW   = ch * imgRatio;
      offsetX = (cw - drawW) / 2;
      offsetY = 0;
    }

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  }

  /* ─── Scroll -> Frame mapping ──────────────── */

  function updateFrame() {
    ticking = false;
    if (!isReady) return;

    const scrollTop    = window.scrollY || window.pageYOffset;
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;

    if (scrollHeight <= 0) {
      if (lastDrawn !== 0) {
        lastDrawn = 0;
        drawFrame(0);
      }
      return;
    }

    const progress   = Math.min(Math.max(scrollTop / scrollHeight, 0), 1);
    const frameIndex = Math.min(
      Math.floor(progress * FRAME_COUNT),
      FRAME_COUNT - 1
    );

    if (frameIndex !== lastDrawn) {
      lastDrawn = frameIndex;
      drawFrame(frameIndex);
    }
  }

  function onScroll() {
    if (!ticking && isReady) {
      ticking = true;
      requestAnimationFrame(updateFrame);
    }
  }

  /* ─── Loading & Progress Management ─────────── */

  function updateProgressDisplay() {
    targetPercent = Math.floor((loadedCount / FRAME_COUNT) * 100);

    // Smoothly step display percentage toward target
    if (displayPercent < targetPercent) {
      displayPercent += Math.ceil((targetPercent - displayPercent) * 0.15) || 1;
      if (displayPercent > targetPercent) displayPercent = targetPercent;
    }

    if (progressBar) progressBar.style.width = `${displayPercent}%`;
    if (progressText) progressText.textContent = `${displayPercent}%`;

    // Once all 240 frames are loaded AND display shows 100%
    if (loadedCount >= FRAME_COUNT && displayPercent >= 100 && !isReady) {
      finishLoading();
      return;
    }

    if (!isReady) {
      requestAnimationFrame(updateProgressDisplay);
    }
  }

  function finishLoading() {
    if (isReady) return;
    isReady = true;

    // Render initial frame to canvas before revealing
    drawFrame(0);
    lastDrawn = 0;

    // Brief pause at 100% for smooth UX
    setTimeout(() => {
      if (loadingScreen) {
        loadingScreen.classList.add("hidden");
      }
      document.body.classList.remove("is-loading");

      // Enable scroll tracking and re-evaluate current scroll position
      setTimeout(() => {
        updateFrame();
      }, 100);
    }, 300);
  }

  /* ─── Preload all 240 frames ───────────────── */

  function preloadFrames() {
    function onItemLoaded() {
      loadedCount++;
    }

    for (let i = 0; i < FRAME_COUNT; i++) {
      const img = new Image();
      images[i] = img;

      img.addEventListener("load", onItemLoaded);
      img.addEventListener("error", onItemLoaded); // Don't block forever if a frame fails

      img.src = framePath(i);
    }

    // Start animated progress loop
    requestAnimationFrame(updateProgressDisplay);

    // Fallback safety timeout (12s max) to guarantee site unlocks on poor connections
    setTimeout(() => {
      if (!isReady) {
        loadedCount = FRAME_COUNT;
        targetPercent = 100;
        displayPercent = 100;
        if (progressBar) progressBar.style.width = "100%";
        if (progressText) progressText.textContent = "100%";
        finishLoading();
      }
    }, 12000);
  }

  /* ─── Bootstrap ───────────────────────────── */

  resizeCanvas();
  preloadFrames();

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", resizeCanvas);
})();
