const songs = [
  { title: "Apna Bana Le", id: "YALvuUpY_b0" },
  { title: "Naina", id: "vKITrWUNpjQ" },
  { title: "Phir Bhi Tumko Chaahunga", id: "q1uPPBJ2tcI" },
  { title: "Zaalima", id: "eXkHvT--DBU" },
  { title: "Aaj Se Teri", id: "1E-ZSGWK6g0" }
];

let player = null;
let currentSong = 0;
let playerReady = false;
let progressTimer = null;
let apiStarted = false;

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

/*
 * YouTube API loader.
 *
 * We intentionally load the API from JavaScript so that there is only
 * one API script and one callback. This avoids duplicate callbacks and
 * race conditions in Live Preview.
 */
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
      "YouTube could not be loaded. Open the site through a local web server and check that YouTube is reachable."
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

      playerVars: {
        controls: 0,
        playsinline: 1,
        rel: 0,

        /*
         * IMPORTANT:
         * The origin is the page's actual origin.
         * Do not hard-code youtube.com here.
         */
        origin: window.location.origin,

        /*
         * Helps YouTube identify the page containing the player.
         */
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

  const song = songs[currentSong];

  songName.textContent = song.title;

  resetProgress();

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

  loadSong(
    (currentSong - 1 + songs.length) % songs.length,
    true
  );
});

volumeInput.addEventListener("input", () => {
  if (!playerReady) return;

  player.setVolume(Number(volumeInput.value));
});

function onPlayerStateChange(event) {
  if (!playerReady) return;

  switch (event.data) {
    case YT.PlayerState.PLAYING:
      playButton.textContent = "❚❚";
      playButton.setAttribute("aria-label", "Pause");
      startProgress();
      break;

    case YT.PlayerState.PAUSED:
    case YT.PlayerState.CUED:
      playButton.textContent = "▶";
      playButton.setAttribute("aria-label", "Play");
      stopProgress();
      break;

    case YT.PlayerState.ENDED:
      playButton.textContent = "▶";
      playButton.setAttribute("aria-label", "Play");
      stopProgress();

      loadSong(
        (currentSong + 1) % songs.length,
        true
      );
      break;
  }
}

function onAutoplayBlocked() {
  console.log("Browser blocked automatic playback. User Play button remains available.");
}

function onPlayerError(event) {
  const messages = {
    2: "Invalid YouTube video ID.",
    5: "This video cannot be played in the HTML5 player.",
    100: "This YouTube video is unavailable.",
    101: "This video does not allow embedded playback.",
    150: "This video does not allow embedded playback.",
    153: "YouTube did not receive the required page identification."
  };

  console.error(
    "YouTube player error:",
    event.data,
    songs[currentSong]?.title
  );

  stopProgress();

  songName.textContent =
    messages[event.data] ||
    "This song could not be played.";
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

  const current = Number(player.getCurrentTime()) || 0;
  const total = Number(player.getDuration()) || 0;

  if (total <= 0) return;

  const percent = Math.min(
    100,
    Math.max(0, (current / total) * 100)
  );

  progress.style.width = `${percent}%`;

  currentTime.textContent = formatTime(current);
  duration.textContent = formatTime(total);

  progressContainer.setAttribute(
    "aria-valuenow",
    String(Math.round(percent))
  );
}

function seekFromClientX(clientX) {
  if (!playerReady || !player) return;

  const rect = progressContainer.getBoundingClientRect();

  if (!rect.width) return;

  const percent = Math.min(
    1,
    Math.max(0, (clientX - rect.left) / rect.width)
  );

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
  if (!playerReady || !player) return;

  const total = Number(player.getDuration()) || 0;
  if (total <= 0) return;

  let target = Number(player.getCurrentTime()) || 0;

  if (event.key === "ArrowRight") {
    target += 5;
  } else if (event.key === "ArrowLeft") {
    target -= 5;
  } else if (event.key === "Home") {
    target = 0;
  } else if (event.key === "End") {
    target = total;
  } else {
    return;
  }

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

/*
 * Start only after the page has loaded.
 */
window.addEventListener("load", loadYouTubeAPI);
