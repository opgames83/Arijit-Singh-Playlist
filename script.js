const songs = [
  { title: "Apna Bana Le", id: "YALvuUpY_b0" },
  { title: "Naina", id: "vKITrWUNpjQ" },
  { title: "Phir Bhi Tumko Chaahunga", id: "q1uPPBJ2tcI" },
  { title: "Zaalima", id: "eXkHvT--DBU" },
  { title: "Aaj Se Teri", id: "1E-ZSGWK6g0" }
];

const PLAY_ICON = `<img src="https://png.pngtree.com/png-vector/20190419/ourmid/pngtree-vector-play-icon-png-image_956416.jpg" alt="Play">`;
const PAUSE_ICON = `<img src="https://cdn-icons-png.flaticon.com/512/10149/10149821.png" alt="Pause">`;

let player = null;
let currentSong = 0;
let playerReady = false;
let progressTimer = null;
let apiStarted = false;
let isAdPlaying = false;

const playButton = document.getElementById("play");
const previousButton = document.getElementById("previous");
const nextButton = document.getElementById("next");
const volumeInput = document.getElementById("volume");
const progressContainer = document.getElementById("progress-container");
const progress = document.getElementById("progress");
const currentTime = document.getElementById("current-time");
const duration = document.getElementById("duration");
const songName = document.getElementById("song-name");

function setControlsEnabled(enabled) {
  playButton.disabled = !enabled;
  previousButton.disabled = !enabled;
  nextButton.disabled = !enabled;
  volumeInput.disabled = !enabled;
}

setControlsEnabled(false);

function loadYouTubeAPI() {
  if (window.YT && typeof window.YT.Player === "function") {
    createPlayer();
    return;
  }

  if (apiStarted) return;
  apiStarted = true;

  window.onYouTubeIframeAPIReady = function () {
    if (window.YT && typeof window.YT.Player === "function") {
      createPlayer();
    } else {
      showError("YouTube API loaded but the player is unavailable.");
    }
  };

  const script = document.createElement("script");
  script.src = "https://www.youtube.com/iframe_api";
  script.async = true;

  script.onerror = function () {
    showError(
      "YouTube could not be loaded. Check your internet connection."
    );
  };

  document.head.appendChild(script);
}

function createPlayer() {
  if (player) return;

  try {
    player = new YT.Player("youtube-player", {
      width: "200",
      height: "200",
      host: "https://www.youtube-nocookie.com",
      playerVars: {
        controls: 0,
        playsinline: 1,
        rel: 0,
        origin: window.location.origin,
        widget_referrer: window.location.href
      },
      events: {
        onReady: onPlayerReady,
        onStateChange: onPlayerStateChange,
        onError: onPlayerError,
        onAutoplayBlocked: onAutoplayBlocked
      }
    });
  } catch (error) {
    console.error("YT.Player error:", error);
    showError("YouTube player could not be created.");
  }
}

function onPlayerReady() {
  playerReady = true;
  setControlsEnabled(true);
  player.setVolume(Number(volumeInput.value));
  loadSong(0, false);
  songName.textContent = songs[currentSong].title;
}

function loadSong(index, autoplay = false) {
  if (!playerReady || !songs[index]) return;

  currentSong = index;
  isAdPlaying = false;
  const song = songs[currentSong];

  songName.textContent = song.title;
  resetProgress();

  // Gaana load hote hi mute rakho taaki ad ka 1st second bhi sunai na de
  player.mute();

  if (autoplay) {
    player.loadVideoById(song.id);
  } else {
    player.cueVideoById(song.id);
  }
}

playButton.addEventListener("click", () => {
  if (!playerReady) return;

  const state = player.getPlayerState();
  if (state === YT.PlayerState.PLAYING) {
    player.pauseVideo();
  } else {
    player.playVideo();
  }
});

nextButton.addEventListener("click", () => {
  if (!playerReady) return;
  loadSong((currentSong + 1) % songs.length, true);
});

previousButton.addEventListener("click", () => {
  if (!playerReady) return;
  loadSong((currentSong - 1 + songs.length) % songs.length, true);
});

volumeInput.addEventListener("input", () => {
  if (!playerReady) return;
  if (!isAdPlaying) {
    player.unMute();
    player.setVolume(Number(volumeInput.value));
  }
});

function checkAdStatus() {
  if (!playerReady || typeof player.getVideoData !== "function") return false;

  const videoData = player.getVideoData();
  const expectedId = songs[currentSong]?.id;

  // Agar video_id abhi load nahi hua ya song ID se alag hai (ad/random promo song)
  if (!videoData || !videoData.video_id || videoData.video_id !== expectedId) {
    if (!isAdPlaying) {
      isAdPlaying = true;
      player.mute();
      songName.textContent = `${songs[currentSong].title} (Ad muted...)`;
    }
    return true;
  } else {
    // Actual song confirm hone par hi awaaz on hogi
    if (isAdPlaying || player.isMuted()) {
      isAdPlaying = false;
      player.unMute();
      player.setVolume(Number(volumeInput.value));
      songName.textContent = songs[currentSong].title;
    }
    return false;
  }
}

function onPlayerStateChange(event) {
  if (!playerReady) return;

  switch (event.data) {
    case YT.PlayerState.PLAYING:
      playButton.innerHTML = PAUSE_ICON;
      playButton.setAttribute("aria-label", "Pause");
      checkAdStatus();
      startProgress();
      break;

    case YT.PlayerState.PAUSED:
    case YT.PlayerState.CUED:
      playButton.innerHTML = PLAY_ICON;
      playButton.setAttribute("aria-label", "Play");
      stopProgress();
      break;

    case YT.PlayerState.ENDED:
      if (isAdPlaying) {
        isAdPlaying = false;
        player.unMute();
        player.setVolume(Number(volumeInput.value));
        songName.textContent = songs[currentSong].title;
        return;
      }

      playButton.innerHTML = PLAY_ICON;
      playButton.setAttribute("aria-label", "Play");
      stopProgress();
      loadSong((currentSong + 1) % songs.length, true);
      break;
  }
}

function onAutoplayBlocked() {
  console.log("Browser blocked automatic playback.");
}

function onPlayerError(event) {
  const messages = {
    2: "Invalid YouTube video ID.",
    5: "HTML5 player error — skipping to next song...",
    100: "Video unavailable — skipping...",
    101: "Embed restricted — skipping to next song...",
    150: "Embed restricted — skipping to next song...",
    153: "Page identification error."
  };

  console.error("YouTube player error:", event.data, songs[currentSong]?.title);
  stopProgress();

  songName.textContent = messages[event.data] || "Error playing song — skipping...";

  if (songs.length > 1 && [5, 100, 101, 150].includes(event.data)) {
    setTimeout(() => {
      loadSong((currentSong + 1) % songs.length, true);
    }, 1500);
  }
}

function showError(message) {
  playerReady = false;
  setControlsEnabled(false);
  songName.textContent = message;
  console.error(message);
}

function startProgress() {
  stopProgress();
  updateProgress();
  progressTimer = setInterval(updateProgress, 250);
}

function stopProgress() {
  if (progressTimer !== null) {
    clearInterval(progressTimer);
    progressTimer = null;
  }
}

function resetProgress() {
  progress.style.width = "0%";
  currentTime.textContent = "0:00";
  duration.textContent = "0:00";
  progressContainer.setAttribute("aria-valuenow", "0");
}

function updateProgress() {
  if (!playerReady || !player) return;

  if (checkAdStatus()) return;

  const current = Number(player.getCurrentTime()) || 0;
  const total = Number(player.getDuration()) || 0;

  if (total <= 0) return;

  const percent = Math.min(100, Math.max(0, (current / total) * 100));

  progress.style.width = `${percent}%`;
  currentTime.textContent = formatTime(current);
  duration.textContent = formatTime(total);
  progressContainer.setAttribute("aria-valuenow", String(Math.round(percent)));
}

function seekFromClientX(clientX) {
  if (!playerReady || !player || isAdPlaying) return;

  const rect = progressContainer.getBoundingClientRect();
  if (!rect.width) return;

  const percent = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const total = Number(player.getDuration()) || 0;

  if (total > 0) {
    player.seekTo(total * percent, true);
    updateProgress();
  }
}

progressContainer.addEventListener("pointerdown", event => {
  if (!playerReady) return;
  event.preventDefault();
  seekFromClientX(event.clientX);
  if (progressContainer.setPointerCapture) {
    progressContainer.setPointerCapture(event.pointerId);
  }
});

progressContainer.addEventListener("pointermove", event => {
  if (!playerReady) return;
  if ((event.buttons & 1) !== 1) return;
  seekFromClientX(event.clientX);
});

progressContainer.addEventListener("keydown", event => {
  if (!playerReady || !player || isAdPlaying) return;

  const total = Number(player.getDuration()) || 0;
  if (total <= 0) return;

  let target = Number(player.getCurrentTime()) || 0;

  if (event.key === "ArrowRight") target += 5;
  else if (event.key === "ArrowLeft") target -= 5;
  else if (event.key === "Home") target = 0;
  else if (event.key === "End") target = total;
  else return;

  event.preventDefault();
  target = Math.min(total, Math.max(0, target));
  player.seekTo(target, true);
  updateProgress();
});

function formatTime(seconds) {
  seconds = Math.floor(Number(seconds) || 0);
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

window.addEventListener("load", loadYouTubeAPI);