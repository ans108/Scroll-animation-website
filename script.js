(() => {
  "use strict";

  /* ─── Config ──────────────────────────────── */
  const FRAME_COUNT  = 240;
  const FRAME_DIR    = "frames/Man_turning_head_slowly_1080p_202608202344_frames";
  const FRAME_PREFIX = "frame_";
  const FRAME_EXT    = ".jpg";
  const PAD_LENGTH   = 6;           // frame_000001 → 6 digits

  /* ─── DOM refs ────────────────────────────── */
  const canvas = document.getElementById("frame-canvas");
  const ctx    = canvas.getContext("2d");
  const progressBar = document.getElementById("progress-bar");
  const progressText = document.getElementById("progress-text");
  const loadingScreen = document.getElementById("loading-screen");

  /* ─── State ───────────────────────────────── */
  const images       = new Array(FRAME_COUNT);
  let   loadedCount  = 0;
  let   lastDrawn    = -1;          // last rendered frame index
  let   ticking      = false;       // rAF de-dup guard

  /* ─── Helpers ─────────────────────────────── */

  /** Build path like "frames/.../frame_000007.jpg" */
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

    // Force re-render at current position
    lastDrawn = -1;
    updateFrame();
  }

  /**
   * Draw a single frame on the canvas using "cover" fit
   * (fills viewport without distortion, crops overflow).
   */
  function drawFrame(index) {
    let img = images[index];
    if (!img) {
      img = new Image();
      images[index] = img;
      img.addEventListener("load", () => {
        loadedCount++;
        const percent = Math.min(100, Math.floor((loadedCount / FRAME_COUNT) * 100));
        if (progressBar) progressBar.style.width = percent + "%";
        if (progressText) progressText.textContent = percent + "%";
        
        if (index === lastDrawn) {
          drawFrame(index);
        }
      });
      img.addEventListener("error", () => { loadedCount++; });
      img.src = framePath(index);
      return;
    }

    if (!img.complete || img.naturalWidth === 0) return;

    const cw = window.innerWidth;
    const ch = window.innerHeight;

    const imgRatio    = img.naturalWidth / img.naturalHeight;
    const canvasRatio = cw / ch;

    let drawW, drawH, offsetX, offsetY;

    if (canvasRatio > imgRatio) {
      // Viewport wider than image → match width
      drawW   = cw;
      drawH   = cw / imgRatio;
      offsetX = 0;
      offsetY = (ch - drawH) / 2;
    } else {
      // Viewport taller than image → match height
      drawH   = ch;
      drawW   = ch * imgRatio;
      offsetX = (cw - drawW) / 2;
      offsetY = 0;
    }

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  }

  /* ─── Scroll → Frame mapping ──────────────── */

  function updateFrame() {
    ticking = false;

    const scrollTop    = window.scrollY || window.pageYOffset;
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;

    if (scrollHeight <= 0) {
      if (lastDrawn !== 0) { lastDrawn = 0; drawFrame(0); }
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
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateFrame);
    }
  }

  /* ─── Preload all frames ──────────────────── */

  function preloadFrames() {
    let initialFramesLoaded = 0;
    const CRITICAL_FRAMES = 5; // Unblock loader early

    function checkCriticalLoad(index) {
      if (index < CRITICAL_FRAMES) {
        initialFramesLoaded++;
        if (initialFramesLoaded === CRITICAL_FRAMES) {
          document.body.classList.remove("is-loading");
          if (loadingScreen) {
            loadingScreen.classList.add("hidden");
          }
          setTimeout(() => {
            lastDrawn = -1;
            updateFrame();
          }, 50);
        }
      }
    }

    // 1. Immediately load critical initial frames
    for (let i = 0; i < CRITICAL_FRAMES; i++) {
      const img = new Image();
      images[i] = img;
      
      img.addEventListener("load", () => {
        loadedCount++;
        const percent = Math.min(100, Math.floor((loadedCount / FRAME_COUNT) * 100));
        if (progressBar) progressBar.style.width = percent + "%";
        if (progressText) progressText.textContent = percent + "%";

        checkCriticalLoad(i);
        
        if (i === 0) {
          drawFrame(0);
          lastDrawn = 0;
        }
      });
      
      img.addEventListener("error", () => {
        loadedCount++;
        checkCriticalLoad(i);
      });
      
      img.src = framePath(i);
    }

    // 2. Queue remaining frames in batches
    let nextIndex = CRITICAL_FRAMES;
    const BATCH_SIZE = 5;

    function loadNextBatch() {
      if (nextIndex >= FRAME_COUNT) return;
      
      const limit = Math.min(nextIndex + BATCH_SIZE, FRAME_COUNT);
      for (let i = nextIndex; i < limit; i++) {
        if (!images[i]) { // check if not already requested by fast scroll
          const img = new Image();
          images[i] = img;
          img.addEventListener("load", () => {
            loadedCount++;
            const percent = Math.min(100, Math.floor((loadedCount / FRAME_COUNT) * 100));
            if (progressBar) progressBar.style.width = percent + "%";
            if (progressText) progressText.textContent = percent + "%";
            
            // if we are currently waiting for this frame, draw it
            if (i === lastDrawn) {
              drawFrame(i);
            }
          });
          img.addEventListener("error", () => { loadedCount++; });
          img.src = framePath(i);
        }
      }
      nextIndex = limit;
      setTimeout(loadNextBatch, 50);
    }
    
    // Start background loading shortly after
    setTimeout(loadNextBatch, 100);
  }

  /* ─── Bootstrap ───────────────────────────── */

  resizeCanvas();
  preloadFrames();

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", resizeCanvas);
})();
