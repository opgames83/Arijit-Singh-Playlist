let songs = [
  { title: "Apna Bana Le", file: "1. Apna Bana Le.mp3" },
  { title: "Zaalima", file: "2. Zaalima.mp3" },
  { title: "Phir Bhi Tumko Chaahunga", file: "3. Phir Bhi Tumko Chaahunga.mp3" },
  { title: "Naina", file: "4. Naina.mp3" },
  { title: "Aaj Se Teri", file: "5. Aaj Se Teri.mp3" }
];

const PLAY_ICON = `<img src="https://png.pngtree.com/png-vector/20190419/ourmid/pngtree-vector-play-icon-png-image_956416.jpg" alt="Play">`;
const PAUSE_ICON = `<img src="https://cdn-icons-png.flaticon.com/512/10149/10149821.png" alt="Pause">`;

const audio = new Audio();
audio.preload = "metadata";

let currentSong = 0;
let candidatePaths = [];
let pathAttempt = 0;
let shouldAutoplay = false;

const playButton = document.getElementById("play");
const previousButton = document.getElementById("previous");
const nextButton = document.getElementById("next");
const volumeInput = document.getElementById("volume");
const progressContainer = document.getElementById("progress-container");
const progress = document.getElementById("progress");
const currentTime = document.getElementById("current-time");
const duration = document.getElementById("duration");
const songName = document.getElementById("song-name");
const pickerBox = document.getElementById("picker-box");
const pickFolderBtn = document.getElementById("pick-folder-btn");
const folderInput = document.getElementById("folder-input");

function getCandidatePaths(song) {
  if (song.blobUrl) {
    return [song.blobUrl];
  }
  return [
    `Songs/${song.file}`,
    `songs/${song.file}`,
    `Songs/Songs/${song.file}`,
    song.file
  ];
}

function tryLoadCurrentCandidate() {
  if (pathAttempt >= candidatePaths.length) {
    songName.textContent = `Songs folder nahi mila — neeche button se folder select karein`;
    pickerBox.hidden = false;
    playButton.innerHTML = PLAY_ICON;
    playButton.setAttribute("aria-label", "Play");
    return;
  }

  const rawPath = candidatePaths[pathAttempt];
  audio.src = rawPath.startsWith("blob:") ? rawPath : encodeURI(rawPath);
  audio.load();

  if (shouldAutoplay) {
    audio.play().catch(err => {
      console.warn("Playback waiting or failed on path:", rawPath, err);
    });
  }
}

function loadSong(index, autoplay = false) {
  if (!songs[index]) return;

  currentSong = index;
  shouldAutoplay = autoplay;
  pathAttempt = 0;

  const song = songs[currentSong];
  candidatePaths = getCandidatePaths(song);

  songName.textContent = song.title;
  resetProgress();

  if (!autoplay) {
    playButton.innerHTML = PLAY_ICON;
    playButton.setAttribute("aria-label", "Play");
  }

  tryLoadCurrentCandidate();
}

pickFolderBtn.addEventListener("click", () => {
  folderInput.click();
});

folderInput.addEventListener("change", event => {
  const files = Array.from(event.target.files || [])
    .filter(f => f.type.startsWith("audio/") || f.name.toLowerCase().endsWith(".mp3"))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  if (!files.length) {
    songName.textContent = "Selected folder mein koi MP3 file nahi mili.";
    return;
  }

  songs = files.map(file => ({
    title: file.name.replace(/^\d+\.\s*/, "").replace(/\.[^/.]+$/, ""),
    file: file.name,
    blobUrl: URL.createObjectURL(file)
  }));

  pickerBox.hidden = true;
  loadSong(0, true);
});

playButton.addEventListener("click", () => {
  if (audio.paused) {
    shouldAutoplay = true;
    audio.play().catch(err => {
      console.error("Playback error:", err);
    });
  } else {
    shouldAutoplay = false;
    audio.pause();
  }
});

nextButton.addEventListener("click", () => {
  loadSong((currentSong + 1) % songs.length, true);
});

previousButton.addEventListener("click", () => {
  loadSong((currentSong - 1 + songs.length) % songs.length, true);
});

volumeInput.addEventListener("input", () => {
  audio.volume = Number(volumeInput.value) / 100;
});

audio.addEventListener("play", () => {
  pickerBox.hidden = true;
  playButton.innerHTML = PAUSE_ICON;
  playButton.setAttribute("aria-label", "Pause");
  songName.textContent = songs[currentSong].title;
});

audio.addEventListener("pause", () => {
  playButton.innerHTML = PLAY_ICON;
  playButton.setAttribute("aria-label", "Play");
});

audio.addEventListener("ended", () => {
  playButton.innerHTML = PLAY_ICON;
  playButton.setAttribute("aria-label", "Play");
  loadSong((currentSong + 1) % songs.length, true);
});

audio.addEventListener("loadedmetadata", () => {
  pickerBox.hidden = true;
  if (Number.isFinite(audio.duration)) {
    duration.textContent = formatTime(audio.duration);
  }
});

audio.addEventListener("timeupdate", updateProgress);

audio.addEventListener("error", () => {
  console.warn("Could not load path:", candidatePaths[pathAttempt]);
  pathAttempt += 1;
  tryLoadCurrentCandidate();
});

function resetProgress() {
  progress.style.width = "0%";
  currentTime.textContent = "0:00";
  duration.textContent = "0:00";
  progressContainer.setAttribute("aria-valuenow", "0");
}

function updateProgress() {
  const current = Number(audio.currentTime) || 0;
  const total = Number(audio.duration) || 0;

  if (!Number.isFinite(total) || total <= 0) return;

  const percent = Math.min(100, Math.max(0, (current / total) * 100));

  progress.style.width = `${percent}%`;
  currentTime.textContent = formatTime(current);
  duration.textContent = formatTime(total);
  progressContainer.setAttribute("aria-valuenow", String(Math.round(percent)));
}

function seekFromClientX(clientX) {
  const rect = progressContainer.getBoundingClientRect();
  if (!rect.width) return;

  const percent = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const total = Number(audio.duration) || 0;

  if (Number.isFinite(total) && total > 0) {
    audio.currentTime = total * percent;
    updateProgress();
  }
}

progressContainer.addEventListener("pointerdown", event => {
  event.preventDefault();
  seekFromClientX(event.clientX);
  if (progressContainer.setPointerCapture) {
    progressContainer.setPointerCapture(event.pointerId);
  }
});

progressContainer.addEventListener("pointermove", event => {
  if ((event.buttons & 1) !== 1) return;
  seekFromClientX(event.clientX);
});

progressContainer.addEventListener("keydown", event => {
  const total = Number(audio.duration) || 0;
  if (!Number.isFinite(total) || total <= 0) return;

  let target = Number(audio.currentTime) || 0;

  if (event.key === "ArrowRight") target += 5;
  else if (event.key === "ArrowLeft") target -= 5;
  else if (event.key === "Home") target = 0;
  else if (event.key === "End") target = total;
  else return;

  event.preventDefault();
  audio.currentTime = Math.min(total, Math.max(0, target));
  updateProgress();
});

function formatTime(seconds) {
  seconds = Math.floor(Number(seconds) || 0);
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

audio.volume = Number(volumeInput.value) / 100;
loadSong(0, false);