const songs = [
  { title: "Apna Bana Le", src: "Songs/1. Apna Bana Le.mp3" },
  { title: "Zaalima", src: "Songs/2. Zaalima.mp3" },
  { title: "Phir Bhi Tumko Chaahunga", src: "Songs/3. Phir Bhi Tumko Chaahunga.mp3" },
  { title: "Naina", src: "Songs/4. Naina.mp3" },
  { title: "Aaj Se Teri", src: "Songs/5. Aaj Se Teri.mp3" }
];

const PLAY_ICON = `<img src="https://png.pngtree.com/png-vector/20190419/ourmid/pngtree-vector-play-icon-png-image_956416.jpg" alt="Play">`;
const PAUSE_ICON = `<img src="https://cdn-icons-png.flaticon.com/512/10149/10149821.png" alt="Pause">`;

const audio = new Audio();
audio.preload = "metadata";

let currentSong = 0;

const playButton = document.getElementById("play");
const previousButton = document.getElementById("previous");
const nextButton = document.getElementById("next");
const volumeInput = document.getElementById("volume");
const progressContainer = document.getElementById("progress-container");
const progress = document.getElementById("progress");
const currentTime = document.getElementById("current-time");
const duration = document.getElementById("duration");
const songName = document.getElementById("song-name");

function loadSong(index, autoplay = false) {
  if (!songs[index]) return;

  currentSong = index;
  const song = songs[currentSong];

  songName.textContent = song.title;
  resetProgress();

  // encodeURI spaces aur special characters ko GitHub URLs ke liye safe banata hai
  audio.src = encodeURI(song.src);
  audio.load();

  if (autoplay) {
    audio.play().catch(err => {
      console.error("Playback error:", err);
      playButton.innerHTML = PLAY_ICON;
      playButton.setAttribute("aria-label", "Play");
    });
  } else {
    playButton.innerHTML = PLAY_ICON;
    playButton.setAttribute("aria-label", "Play");
  }
}

playButton.addEventListener("click", () => {
  if (audio.paused) {
    audio.play().catch(err => {
      console.error("Playback error:", err);
    });
  } else {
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
  playButton.innerHTML = PAUSE_ICON;
  playButton.setAttribute("aria-label", "Pause");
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
  if (Number.isFinite(audio.duration)) {
    duration.textContent = formatTime(audio.duration);
  }
});

audio.addEventListener("timeupdate", updateProgress);

audio.addEventListener("error", () => {
  console.error("Audio file load error:", songs[currentSong]?.src);
  songName.textContent = `Could not load "${songs[currentSong]?.title}" — check Songs folder`;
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

// Initial setup
audio.volume = Number(volumeInput.value) / 100;
loadSong(0, false);