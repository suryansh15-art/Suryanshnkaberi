import { initializeApp } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBKFVE5tON8Rw9_iKmKu0nrrHJliY1s_3w",
  authDomain: "kaberi-anni.firebaseapp.com",
  projectId: "kaberi-anni",
  storageBucket: "kaberi-anni.firebasestorage.app",
  messagingSenderId: "1033270696971",
  appId: "1:1033270696971:web:55f31ccdb432ce5cabfb0e",
  measurementId: "G-KM24SKLFKE"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const bucketRef = collection(db, "bucketList");

const RELATIONSHIP_START = new Date("2025-08-15T00:00:00+05:30");
const hoursCounter = document.getElementById("hoursCounter");
const daysCounter = document.getElementById("daysCounter");

function updateTogetherCounter() {
  const elapsed = Math.max(0, Date.now() - RELATIONSHIP_START.getTime());
  hoursCounter.textContent = Math.floor(elapsed / 3_600_000).toLocaleString("en-IN");
  daysCounter.textContent = Math.floor(elapsed / 86_400_000).toLocaleString("en-IN");
}
updateTogetherCounter();
setInterval(updateTogetherCounter, 30_000);

const toast = document.getElementById("toast");
let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2100);
}
document.querySelectorAll("[data-placeholder-link]").forEach((card) => {
  card.addEventListener("click", (event) => {
    event.preventDefault();
    showToast("Link will be added soon ✦");
  });
});

const starterItems = [
  { id: "01-mountains-trip", text: "Pahaado pe ghumne jaana together" },
  { id: "02-cooking", text: "Cooking together" },
  { id: "03-sofa-movie", text: "Watching a movie/series while cuddling on a sofa" },
  { id: "04-mountain-cafe", text: "Going on a small date in a cafe somewhere in the mountains" },
  { id: "05-getting-married", text: "Getting married" }
];

const bucketList = document.getElementById("bucketList");
const bucketForm = document.getElementById("bucketForm");
const bucketInput = document.getElementById("bucketInput");
const bucketProgress = document.getElementById("bucketProgress");
const progressRing = document.querySelector(".progress-ring");
let bucketItems = [];
let seeded = false;

function updateProgress() {
  const completed = bucketItems.filter((item) => item.done).length;
  const percent = bucketItems.length ? Math.round((completed / bucketItems.length) * 100) : 0;
  bucketProgress.textContent = `${percent}%`;
  progressRing.style.setProperty("--progress", `${percent}%`);
}

function renderBucketList() {
  bucketList.innerHTML = "";
  bucketItems.forEach((item) => {
    const row = document.createElement("div");
    row.className = `bucket-item${item.done ? " done" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.className = "bucket-check";
    checkbox.type = "checkbox";
    checkbox.checked = item.done;
    checkbox.setAttribute("aria-label", `Mark ${item.text} as complete`);
    checkbox.addEventListener("change", async () => {
      try {
        await updateDoc(doc(db, "bucketList", item.id), { done: checkbox.checked, updatedAt: serverTimestamp() });
      } catch (error) {
        checkbox.checked = !checkbox.checked;
        showToast("Could not sync — try again ♡");
        console.error(error);
      }
    });

    const text = document.createElement("span");
    text.className = "bucket-text";
    text.textContent = item.text;

    const remove = document.createElement("button");
    remove.className = "delete-item";
    remove.type = "button";
    remove.setAttribute("aria-label", `Delete ${item.text}`);
    remove.textContent = "×";
    remove.addEventListener("click", async () => {
      try {
        await deleteDoc(doc(db, "bucketList", item.id));
      } catch (error) {
        showToast("Could not delete — try again ♡");
        console.error(error);
      }
    });

    row.append(checkbox, text, remove);
    bucketList.appendChild(row);
  });
  updateProgress();
}

async function seedStarterItems() {
  if (seeded) return;
  seeded = true;
  try {
    await Promise.all(starterItems.map((item, index) => setDoc(doc(db, "bucketList", item.id), {
      text: item.text,
      done: false,
      order: index + 1,
      createdAt: serverTimestamp()
    })));
  } catch (error) {
    seeded = false;
    showToast("Bucket list couldn't connect ♡");
    console.error(error);
  }
}

onSnapshot(bucketRef, async (snapshot) => {
  if (snapshot.empty) {
    await seedStarterItems();
    return;
  }
  bucketItems = snapshot.docs.map((snap) => ({ id: snap.id, ...snap.data() }));
  bucketItems.sort((a, b) => (a.order ?? 999999) - (b.order ?? 999999));
  renderBucketList();
}, (error) => {
  console.error(error);
  bucketList.innerHTML = '<div class="bucket-error">Could not connect to our shared list. Refresh and try again ♡</div>';
  showToast("Firebase connection failed ♡");
});

bucketForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = bucketInput.value.trim();
  if (!text) return;
  const button = bucketForm.querySelector("button");
  button.disabled = true;
  try {
    await addDoc(bucketRef, {
      text,
      done: false,
      order: Date.now(),
      createdAt: serverTimestamp()
    });
    bucketInput.value = "";
  } catch (error) {
    showToast("Could not add it — try again ♡");
    console.error(error);
  } finally {
    button.disabled = false;
  }
});

// Voice note player
const voiceNote = document.getElementById("voiceNote");
const voicePlay = document.getElementById("voicePlay");
const voiceCard = document.querySelector(".voice-card");
const voiceProgress = document.getElementById("voiceProgress");

if (voiceNote && voicePlay) {
  voicePlay.addEventListener("click", async () => {
    if (voiceNote.paused) {
      try {
        await voiceNote.play();
      } catch (error) {
        showToast("Tap once more to play ♡");
        console.error(error);
      }
    } else {
      voiceNote.pause();
    }
  });

  voiceNote.addEventListener("play", () => {
    voicePlay.textContent = "❚❚ Pause";
    voiceCard?.classList.add("playing");
  });
  voiceNote.addEventListener("pause", () => {
    if (!voiceNote.ended) voicePlay.textContent = "▶ Play this";
    voiceCard?.classList.remove("playing");
  });
  voiceNote.addEventListener("timeupdate", () => {
    const pct = voiceNote.duration ? (voiceNote.currentTime / voiceNote.duration) * 100 : 0;
    if (voiceProgress) voiceProgress.style.width = `${pct}%`;
  });
  voiceNote.addEventListener("ended", () => {
    voicePlay.textContent = "▶ Play this";
    voiceCard?.classList.remove("playing");
    if (voiceProgress) voiceProgress.style.width = "0%";
  });
}

// Peppa follows the cursor on desktop and the latest tap on touch devices.
const peppaFollower = document.getElementById("peppaFollower");
const peppaSprite = document.getElementById("peppaSprite");

if (peppaFollower && peppaSprite) {
  const runFrames = [1, 2, 3, 4].map((n) => `assets/peppa/run_${n}.png`);
  const idleFrames = [1, 2].map((n) => `assets/peppa/idle_${n}.png`);
  const arriveFrame = "assets/peppa/arrive.png";

  let x = Math.min(60, window.innerWidth * 0.18);
  let y = Math.max(70, window.innerHeight - 90);
  let targetX = x;
  let targetY = y;
  let frame = 0;
  let lastFrameAt = 0;
  let lastIdleAt = 0;
  let arrivingUntil = 0;
  let direction = 1;

  const clampTarget = (clientX, clientY) => {
    const padX = window.innerWidth < 720 ? 36 : 46;
    const padY = window.innerWidth < 720 ? 44 : 54;
    targetX = Math.max(padX, Math.min(window.innerWidth - padX, clientX));
    targetY = Math.max(padY, Math.min(window.innerHeight - padY, clientY));
  };

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      clampTarget(event.clientX, event.clientY);
    }
  }, { passive: true });

  window.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") clampTarget(event.clientX, event.clientY);
  }, { passive: true });

  window.addEventListener("resize", () => clampTarget(targetX, targetY));

  function animatePeppa(now) {
    const dx = targetX - x;
    const dy = targetY - y;
    const distance = Math.hypot(dx, dy);
    const moving = distance > 34;

    if (moving) {
      direction = dx < -2 ? -1 : dx > 2 ? 1 : direction;
      const speed = Math.min(7.2, Math.max(2.2, distance * 0.045));
      x += (dx / distance) * speed;
      y += (dy / distance) * speed;
      arrivingUntil = 0;

      if (now - lastFrameAt > 95) {
        frame = (frame + 1) % runFrames.length;
        peppaSprite.src = runFrames[frame];
        lastFrameAt = now;
      }
    } else {
      if (!arrivingUntil) {
        arrivingUntil = now + 650;
        peppaSprite.src = arriveFrame;
      } else if (now > arrivingUntil && now - lastIdleAt > 760) {
        frame = (frame + 1) % idleFrames.length;
        peppaSprite.src = idleFrames[frame];
        lastIdleAt = now;
      }
    }

    peppaFollower.style.left = `${x}px`;
    peppaFollower.style.top = `${y}px`;
    peppaSprite.style.transform = `scaleX(${direction})`;
    requestAnimationFrame(animatePeppa);
  }
  requestAnimationFrame(animatePeppa);
}
