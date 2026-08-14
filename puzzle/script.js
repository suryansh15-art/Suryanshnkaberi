(() => {
  "use strict";

  const ROWS = 8;
  const COLS = 8;
  const TOTAL = ROWS * COLS;

  const canvas = document.getElementById("puzzleCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const progressEl = document.getElementById("progress");
  const shuffleBtn = document.getElementById("shuffleBtn");
  const startHint = document.getElementById("startHint");
  const startScreen = document.getElementById("startScreen");
  const startPuzzleBtn = document.getElementById("startPuzzleBtn");
  const videoFlash = document.getElementById("videoFlash");
  const flashVideo = document.getElementById("flashVideo");
  const continueScreen = document.getElementById("continueScreen");
  const continuePuzzleBtn = document.getElementById("continuePuzzleBtn");
  const finalReveal = document.getElementById("finalReveal");
  const musicControls = document.getElementById("musicControls");
  const musicToggle = document.getElementById("musicToggle");
  const nextTrackBtn = document.getElementById("nextTrackBtn");
  const trackName = document.getElementById("trackName");
  const bgMusic = document.getElementById("bgMusic");

  const playlist = [
    { src: "assets/phool.mp3", name: "Phool" },
    { src: "assets/say-yes-to-heaven.mp3", name: "Say Yes To Heaven" }
  ];

  let trackIndex = 0;
  let puzzleStarted = false;
  let waitingForContinue = false;
  let finalPending = false;

  const image = new Image();
  image.src = "assets/puzzle-image.png";

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let vw = innerWidth;
  let vh = innerHeight;

  let board = { x: 0, y: 0, w: 0, h: 0 };
  let pieceW = 0;
  let pieceH = 0;
  let tab = 0;
  let pieces = [];
  let lockedCount = 0;
  let dragging = null;
  let dragOffset = { x: 0, y: 0 };
  let zCounter = 100;
  let initialized = false;
  let resizeTimer = 0;

  const rand = (min, max) => Math.random() * (max - min) + min;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  function resizeCanvas() {
    vw = innerWidth;
    vh = innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    calculateBoard();

    if (!initialized) {
      buildPieces();
      initialized = true;
    } else {
      const old = pieces.map(p => ({
        row: p.row,
        col: p.col,
        locked: p.locked,
        xRatio: p.x / Math.max(1, vw),
        yRatio: p.y / Math.max(1, vh)
      }));

      buildPieces(true);

      for (const p of pieces) {
        const previous = old.find(o => o.row === p.row && o.col === p.col);
        if (!previous) continue;
        if (previous.locked) {
          lockPiece(p, false);
        } else {
          p.x = clamp(previous.xRatio * vw, -tab, vw - p.drawW + tab);
          p.y = clamp(previous.yRatio * vh, -tab, vh - p.drawH + tab);
        }
      }
    }

    draw();
  }

  function calculateBoard() {
    const imageAspect = image.naturalWidth / image.naturalHeight || (1024 / 1536);
    const topSpace = vw < 600 ? 76 : 74;
    const bottomSpace = vw < 600 ? 110 : 68;
    const sideSpace = vw < 600 ? 16 : 160;

    const maxW = Math.max(240, vw - sideSpace * 2);
    const maxH = Math.max(360, vh - topSpace - bottomSpace);

    let w = Math.min(maxW, maxH * imageAspect);
    let h = w / imageAspect;

    if (h > maxH) {
      h = maxH;
      w = h * imageAspect;
    }

    board.w = w;
    board.h = h;
    board.x = (vw - w) / 2;
    board.y = topSpace + (maxH - h) / 2;

    pieceW = board.w / COLS;
    pieceH = board.h / ROWS;
    tab = Math.min(pieceW, pieceH) * 0.22;
  }

  function makeEdges() {
    const edges = Array.from({ length: ROWS }, () =>
      Array.from({ length: COLS }, () => ({ top: 0, right: 0, bottom: 0, left: 0 }))
    );

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (r === 0) edges[r][c].top = 0;
        else edges[r][c].top = -edges[r - 1][c].bottom;

        if (c === 0) edges[r][c].left = 0;
        else edges[r][c].left = -edges[r][c - 1].right;

        edges[r][c].right = c === COLS - 1 ? 0 : (Math.random() > 0.5 ? 1 : -1);
        edges[r][c].bottom = r === ROWS - 1 ? 0 : (Math.random() > 0.5 ? 1 : -1);
      }
    }

    return edges;
  }

  function buildPieces(preserveEdges = false) {
    const existingEdges = preserveEdges && pieces.length
      ? pieces.map(p => ({ row: p.row, col: p.col, edges: p.edges }))
      : null;

    const edgeGrid = makeEdges();
    pieces = [];

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const kept = existingEdges?.find(e => e.row === row && e.col === col);
        const edges = kept ? kept.edges : edgeGrid[row][col];

        const p = {
          row,
          col,
          edges,
          correctX: board.x + col * pieceW - tab,
          correctY: board.y + row * pieceH - tab,
          x: 0,
          y: 0,
          drawW: pieceW + tab * 2,
          drawH: pieceH + tab * 2,
          locked: false,
          z: zCounter++,
          canvas: null
        };

        p.canvas = renderPieceCanvas(p);
        pieces.push(p);
      }
    }

    scatterPieces();
  }

  function piecePath(context, x, y, w, h, t, edges) {
    const neck = 0.28;
    const shoulder = 0.34;
    const radius = t * 0.62;

    context.beginPath();
    context.moveTo(x, y);

    // Top
    if (edges.top === 0) {
      context.lineTo(x + w, y);
    } else {
      const s = edges.top;
      context.lineTo(x + w * shoulder, y);
      context.bezierCurveTo(
        x + w * (shoulder + neck * 0.30), y,
        x + w * (0.5 - neck * 0.46), y - s * radius,
        x + w * 0.5, y - s * radius
      );
      context.bezierCurveTo(
        x + w * (0.5 + neck * 0.46), y - s * radius,
        x + w * (1 - shoulder - neck * 0.30), y,
        x + w * (1 - shoulder), y
      );
      context.lineTo(x + w, y);
    }

    // Right
    if (edges.right === 0) {
      context.lineTo(x + w, y + h);
    } else {
      const s = edges.right;
      context.lineTo(x + w, y + h * shoulder);
      context.bezierCurveTo(
        x + w, y + h * (shoulder + neck * 0.30),
        x + w + s * radius, y + h * (0.5 - neck * 0.46),
        x + w + s * radius, y + h * 0.5
      );
      context.bezierCurveTo(
        x + w + s * radius, y + h * (0.5 + neck * 0.46),
        x + w, y + h * (1 - shoulder - neck * 0.30),
        x + w, y + h * (1 - shoulder)
      );
      context.lineTo(x + w, y + h);
    }

    // Bottom (travel right to left)
    if (edges.bottom === 0) {
      context.lineTo(x, y + h);
    } else {
      const s = edges.bottom;
      context.lineTo(x + w * (1 - shoulder), y + h);
      context.bezierCurveTo(
        x + w * (1 - shoulder - neck * 0.30), y + h,
        x + w * (0.5 + neck * 0.46), y + h + s * radius,
        x + w * 0.5, y + h + s * radius
      );
      context.bezierCurveTo(
        x + w * (0.5 - neck * 0.46), y + h + s * radius,
        x + w * (shoulder + neck * 0.30), y + h,
        x + w * shoulder, y + h
      );
      context.lineTo(x, y + h);
    }

    // Left (travel bottom to top)
    if (edges.left === 0) {
      context.lineTo(x, y);
    } else {
      const s = edges.left;
      context.lineTo(x, y + h * (1 - shoulder));
      context.bezierCurveTo(
        x, y + h * (1 - shoulder - neck * 0.30),
        x - s * radius, y + h * (0.5 + neck * 0.46),
        x - s * radius, y + h * 0.5
      );
      context.bezierCurveTo(
        x - s * radius, y + h * (0.5 - neck * 0.46),
        x, y + h * (shoulder + neck * 0.30),
        x, y + h * shoulder
      );
      context.lineTo(x, y);
    }

    context.closePath();
  }

  function renderPieceCanvas(piece) {
    const scale = Math.min(dpr, 2);
    const off = document.createElement("canvas");
    off.width = Math.ceil(piece.drawW * scale);
    off.height = Math.ceil(piece.drawH * scale);
    const o = off.getContext("2d");
    o.scale(scale, scale);

    const px = tab;
    const py = tab;

    o.save();
    piecePath(o, px, py, pieceW, pieceH, tab, piece.edges);
    o.clip();

    const sx = piece.col * (image.naturalWidth / COLS) - (tab / pieceW) * (image.naturalWidth / COLS);
    const sy = piece.row * (image.naturalHeight / ROWS) - (tab / pieceH) * (image.naturalHeight / ROWS);
    const sw = (image.naturalWidth / COLS) * (piece.drawW / pieceW);
    const sh = (image.naturalHeight / ROWS) * (piece.drawH / pieceH);

    o.drawImage(image, sx, sy, sw, sh, 0, 0, piece.drawW, piece.drawH);
    o.restore();

    o.save();
    piecePath(o, px, py, pieceW, pieceH, tab, piece.edges);
    o.lineWidth = 1.2;
    o.strokeStyle = "rgba(255,255,255,.52)";
    o.stroke();
    o.restore();

    return off;
  }

  function scatterPieces() {
    const margin = 8;
    for (const p of pieces) {
      if (p.locked) continue;

      let x = 0;
      let y = 0;
      let tries = 0;

      do {
        x = rand(margin - tab, vw - p.drawW - margin + tab);
        y = rand(55 - tab, vh - p.drawH - margin + tab);
        tries++;
      } while (tries < 120 && overlapsBoardCenter(x, y, p.drawW, p.drawH));

      p.x = x;
      p.y = y;
      p.z = zCounter++;
    }

    draw();
  }

  function overlapsBoardCenter(x, y, w, h) {
    const pad = vw < 600 ? -pieceW * 0.18 : pieceW * 0.10;
    return !(
      x + w < board.x + pad ||
      x > board.x + board.w - pad ||
      y + h < board.y + pad ||
      y > board.y + board.h - pad
    );
  }

  function drawBackdrop() {
    ctx.fillStyle = "#09070c";
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.filter = "blur(22px)";
    ctx.drawImage(image, -40, -40, vw + 80, vh + 80);
    ctx.restore();

    const vignette = ctx.createRadialGradient(vw / 2, vh * 0.42, 40, vw / 2, vh * 0.42, Math.max(vw, vh) * 0.75);
    vignette.addColorStop(0, "rgba(0,0,0,.05)");
    vignette.addColorStop(1, "rgba(0,0,0,.72)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, vw, vh);
  }

  function drawBoard() {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.55)";
    ctx.shadowBlur = 30;
    ctx.fillStyle = "rgba(0,0,0,.28)";
    ctx.fillRect(board.x, board.y, board.w, board.h);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = lockedCount === TOTAL ? 1 : 0.10;
    ctx.drawImage(image, board.x, board.y, board.w, board.h);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,.26)";
    ctx.lineWidth = 1;
    ctx.strokeRect(board.x - 1, board.y - 1, board.w + 2, board.h + 2);
    ctx.restore();
  }

  function drawPiece(p) {
    ctx.save();

    if (!p.locked) {
      ctx.shadowColor = "rgba(0,0,0,.70)";
      ctx.shadowBlur = dragging === p ? 20 : 10;
      ctx.shadowOffsetY = dragging === p ? 8 : 4;
    }

    ctx.drawImage(p.canvas, p.x, p.y, p.drawW, p.drawH);
    ctx.restore();
  }

  function draw() {
    drawBackdrop();
    drawBoard();

    pieces
      .slice()
      .sort((a, b) => a.z - b.z)
      .forEach(drawPiece);
  }

  function pointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  function alphaHit(piece, x, y) {
    const localX = x - piece.x;
    const localY = y - piece.y;
    if (localX < 0 || localY < 0 || localX >= piece.drawW || localY >= piece.drawH) {
      return false;
    }

    const sample = document.createElement("canvas");
    sample.width = piece.canvas.width;
    sample.height = piece.canvas.height;
    const sctx = sample.getContext("2d");
    sctx.drawImage(piece.canvas, 0, 0);
    const px = Math.floor((localX / piece.drawW) * sample.width);
    const py = Math.floor((localY / piece.drawH) * sample.height);
    return sctx.getImageData(px, py, 1, 1).data[3] > 20;
  }

  function pieceAt(x, y) {
    const candidates = pieces
      .filter(p => !p.locked)
      .sort((a, b) => b.z - a.z);

    for (const p of candidates) {
      if (alphaHit(p, x, y)) return p;
    }
    return null;
  }

  function onPointerDown(event) {
    if (!puzzleStarted || waitingForContinue || finalPending) return;
    const pos = pointerPosition(event);
    const p = pieceAt(pos.x, pos.y);
    if (!p) return;

    dragging = p;
    p.z = zCounter++;
    dragOffset.x = pos.x - p.x;
    dragOffset.y = pos.y - p.y;
    canvas.classList.add("dragging");
    canvas.setPointerCapture(event.pointerId);
    startHint.style.opacity = "0";
    draw();
  }

  function onPointerMove(event) {
    if (!dragging) return;
    const pos = pointerPosition(event);

    dragging.x = clamp(pos.x - dragOffset.x, -tab, vw - dragging.drawW + tab);
    dragging.y = clamp(pos.y - dragOffset.y, -tab, vh - dragging.drawH + tab);
    draw();
  }

  function onPointerUp(event) {
    if (!dragging) return;
    const p = dragging;
    dragging = null;
    canvas.classList.remove("dragging");

    const centerX = p.x + p.drawW / 2;
    const centerY = p.y + p.drawH / 2;
    const correctCenterX = p.correctX + p.drawW / 2;
    const correctCenterY = p.correctY + p.drawH / 2;
    const distance = Math.hypot(centerX - correctCenterX, centerY - correctCenterY);
    const snapDistance = Math.max(26, Math.min(pieceW, pieceH) * 0.62);

    if (distance <= snapDistance) {
      lockPiece(p, true);
    }

    draw();
  }

  function lockPiece(piece, countIt = true) {
    piece.x = piece.correctX;
    piece.y = piece.correctY;
    piece.locked = true;
    piece.z = 0;

    if (countIt) {
      lockedCount++;
      progressEl.textContent = `${lockedCount} / ${TOTAL}`;
      navigator.vibrate?.(35);
      if (lockedCount % 8 === 0) {
        playFlashVideo(lockedCount === TOTAL);
      }

    }
  }

  function playFlashVideo(isFinal = false) {
    waitingForContinue = true;
    finalPending = isFinal;

    bgMusic.pause();
    videoFlash.classList.remove("hidden");
    requestAnimationFrame(() => videoFlash.classList.add("show"));

    flashVideo.pause();
    flashVideo.currentTime = 0;
    flashVideo.muted = true;

    const finish = () => {
      flashVideo.pause();
      flashVideo.removeEventListener("ended", finish);
      videoFlash.classList.remove("show");

      setTimeout(() => {
        videoFlash.classList.add("hidden");

        if (isFinal) {
          showFinalReveal();
        } else {
          continueScreen.classList.remove("hidden");
        }
      }, 220);
    };

    flashVideo.addEventListener("ended", finish, { once: true });

    const p = flashVideo.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => setTimeout(finish, 4000));
    }
  }

  function loadTrack(index, autoplay = true) {
    trackIndex = (index + playlist.length) % playlist.length;
    bgMusic.src = playlist[trackIndex].src;
    trackName.textContent = playlist[trackIndex].name;
    bgMusic.loop = false;
    bgMusic.volume = 0.42;

    if (autoplay) {
      bgMusic.play().catch(() => {});
    }
  }

  function showFinalReveal() {
    waitingForContinue = true;
    finalReveal.classList.remove("hidden");
    requestAnimationFrame(() => finalReveal.classList.add("show"));
    bgMusic.play().catch(() => {});
  }

  function resetPuzzle() {
    flashVideo.pause();
    flashVideo.currentTime = 0;
    videoFlash.classList.add("hidden");
    videoFlash.classList.remove("show");
    continueScreen.classList.add("hidden");
    finalReveal.classList.add("hidden");
    finalReveal.classList.remove("show");

    lockedCount = 0;
    waitingForContinue = false;
    finalPending = false;
    progressEl.textContent = `0 / ${TOTAL}`;

    for (const p of pieces) {
      p.locked = false;
      p.z = zCounter++;
    }

    scatterPieces();
  }

  shuffleBtn.addEventListener("click", resetPuzzle);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);


  startPuzzleBtn.addEventListener("click", () => {
    puzzleStarted = true;
    startScreen.classList.add("hidden");
    musicControls.classList.remove("hidden");
    loadTrack(0, true);
    draw();
  });

  continuePuzzleBtn.addEventListener("click", () => {
    continueScreen.classList.add("hidden");
    waitingForContinue = false;
    bgMusic.play().catch(() => {});
    draw();
  });

  musicToggle.addEventListener("click", () => {
    if (bgMusic.paused) {
      bgMusic.play().catch(() => {});
      musicToggle.textContent = "♫";
      musicToggle.setAttribute("aria-label", "Pause music");
    } else {
      bgMusic.pause();
      musicToggle.textContent = "▶";
      musicToggle.setAttribute("aria-label", "Play music");
    }
  });

  nextTrackBtn.addEventListener("click", () => {
    loadTrack(trackIndex + 1, true);
  });

  bgMusic.addEventListener("ended", () => {
    loadTrack(trackIndex + 1, true);
  });

  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeCanvas, 120);
  });

  image.addEventListener("load", resizeCanvas);
  image.addEventListener("error", () => {
    document.body.innerHTML = "<p style='padding:30px;color:white'>Puzzle image could not be loaded.</p>";
  });
})();
