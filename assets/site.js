/* The pages, navigation links and sample files also work without this script. */
(function () {
  "use strict";

  const root = document.documentElement;
  const theme = document.querySelector(".theme");
  if (theme) {
    const colour = document.querySelector('meta[name="theme-color"]');
    const system = matchMedia("(prefers-color-scheme: dark)");
    function show(value) {
      root.dataset.theme = value;
      theme.setAttribute("aria-label", value === "dark" ? "Use the light theme" : "Use the dark theme");
      colour.content = getComputedStyle(root).getPropertyValue("--paper").trim();
    }
    show(root.dataset.theme);
    theme.hidden = false;
    theme.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem("theme", next); } catch (error) {}
      show(next);
    });
    system.addEventListener("change", event => {
      try { if (localStorage.getItem("theme")) return; } catch (error) {}
      show(event.matches ? "dark" : "light");
    });
  }

  const menu = document.querySelector(".menu");
  if (menu) {
    const links = document.getElementById("site-links");
    const models = links.querySelector("details");
    const expanded = () => menu.getAttribute("aria-expanded") === "true";
    function setOpen(open) {
      menu.setAttribute("aria-expanded", String(open));
      menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      menu.querySelector("use").setAttribute("href", "/assets/icons.svg#" + (open ? "close" : "menu"));
      if (!open) models.open = false;
    }
    function dismiss(event) {
      if (menu.contains(event.target)) return;
      if (!models.contains(event.target)) models.open = false;
      if (!links.contains(event.target) || (event.type === "click" && event.target.closest("a"))) setOpen(false);
    }
    menu.hidden = false;
    menu.addEventListener("click", () => setOpen(!expanded()));
    document.addEventListener("click", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      if (models.open) {
        models.open = false;
        models.querySelector("summary").focus();
      } else if (expanded()) {
        setOpen(false);
        menu.focus();
      }
    });
    matchMedia("(max-width: 980px)").addEventListener("change", () => setOpen(false));
  }

  /* The brand's skyline, also used by the social cover renderer. */
  const peaks = [[.05, .30, .09], [.18, .54, .10], [.32, .40, .08], [.46, .70, .10], [.64, 1, .13], [.79, .58, .09], [.93, .36, .08]];
  function noise(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  function draw(range) {
    const style = getComputedStyle(range);
    const pitch = parseFloat(style.getPropertyValue("--bar")) + parseFloat(style.getPropertyValue("--gap"));
    const count = Math.ceil(range.clientWidth / pitch) + 1;
    const bars = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      let h = .08;
      for (const [x, top, width] of peaks) {
        const distance = Math.abs(i / (count - 1) - x) / width;
        if (distance < 1) h = Math.max(h, top * (1 - distance) + .08 * distance);
      }
      h = Math.min(1, h * (.9 + .2 * noise(i)));
      const cap = Math.max(0, Math.round((h - .52) * range.clientHeight * (.75 + .5 * noise(i + 99))));
      const bar = document.createElement("i");
      bar.style.setProperty("--h", (h * 100).toFixed(1));
      bar.style.setProperty("--cap", `${cap}px`);
      bars.append(bar);
    }
    range.replaceChildren(bars);
  }
  document.querySelectorAll(".range").forEach(range => {
    if ("ResizeObserver" in window) new ResizeObserver(() => draw(range)).observe(range);
    else draw(range);
  });

  /* Each hex digit is one measured level, scaled from 0 to 15. No audio download until a listener presses play. */
  document.querySelectorAll("[data-wave]").forEach(wave => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const line = document.createElementNS(svg.namespaceURI, "path");
    const levels = Array.from(wave.dataset.wave, digit => parseInt(digit, 16) + 1);
    svg.setAttribute("viewBox", `0 0 ${levels.length * 4} 36`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    line.setAttribute("d", levels.map((h, i) => `M${i * 4 + 2} ${18 - h}v${2 * h}`).join(""));
    line.setAttribute("stroke", "currentColor");
    line.setAttribute("stroke-linecap", "round");
    line.setAttribute("stroke-width", "2.3");
    svg.append(line);
    wave.append(svg, svg.cloneNode(true));
  });

  const samples = document.querySelectorAll(".sample");
  samples.forEach(sample => {
    const audio = sample.querySelector("audio");
    const error = document.createElement("p");
    error.className = "audio-error";
    error.setAttribute("role", "status");
    error.hidden = true;
    sample.append(error);
    let current;
    let frame;

    function state(playing) {
      if (!current) return;
      current.classList.toggle("playing", playing);
      current.querySelector(".play").setAttribute("aria-pressed", String(playing));
      const label = current.querySelector(".listen-label");
      if (label) label.textContent = playing ? "Pause" : "Hear Suseli";
    }
    function progress() {
      if (!current) return;
      const fraction = audio.duration ? audio.currentTime / audio.duration : 0;
      current.style.setProperty("--progress", `${fraction * 100}%`);
      const time = current.querySelector(".time");
      if (time && audio.duration) time.textContent = "0:" + String(Math.round(audio.duration - audio.currentTime)).padStart(2, "0");
      const seek = current.querySelector(".seek");
      if (seek) seek.value = fraction * 100;
      if (!audio.paused) frame = requestAnimationFrame(progress);
    }
    function reset() {
      if (!current) return;
      cancelAnimationFrame(frame);
      state(false);
      current.classList.remove("started");
      current.style.removeProperty("--progress");
      const time = current.querySelector(".time");
      if (time) time.textContent = time.dataset.length;
      const seek = current.querySelector(".seek");
      if (seek) seek.value = 0;
      current = null;
    }
    function play(track) {
      error.hidden = true;
      if (current !== track) {
        audio.pause();
        reset();
        current = track;
        audio.src = track.dataset.src;
      } else if (!audio.paused) {
        audio.pause();
        return;
      }
      audio.play().catch(reason => {
        if (reason.name === "AbortError" || track !== current) return;
        reset();
        error.textContent = "The recording couldn’t play. Please try again.";
        error.hidden = false;
      });
    }
    sample.querySelectorAll(".track").forEach(track => {
      const button = track.querySelector(".play");
      button.hidden = false;
      button.addEventListener("click", () => play(track));
      const time = track.querySelector(".time");
      if (time) time.dataset.length = time.textContent;
      const wave = track.querySelector(".recording .wave");
      if (!wave) return;
      const seek = document.createElement("input");
      seek.type = "range";
      seek.className = "seek";
      seek.value = 0;
      seek.setAttribute("aria-label", "Seek within Suseli’s introduction");
      seek.addEventListener("input", () => {
        if (track !== current) play(track);
        if (audio.duration) audio.currentTime = audio.duration * seek.value / 100;
      });
      audio.addEventListener("loadedmetadata", () => {
        if (current === track && seek.value > 0) audio.currentTime = audio.duration * seek.value / 100;
      });
      wave.removeAttribute("aria-hidden");
      wave.append(seek);
    });
    audio.addEventListener("play", () => {
      samples.forEach(other => { if (sample !== other) other.querySelector("audio").pause(); });
      if (current) current.classList.add("started");
      state(true);
    });
    audio.addEventListener("playing", () => {
      cancelAnimationFrame(frame);
      progress();
    });
    audio.addEventListener("pause", () => {
      cancelAnimationFrame(frame);
      state(false);
    });
    audio.addEventListener("timeupdate", () => { if (audio.paused) progress(); });
    audio.addEventListener("ended", reset);
  });

  document.querySelectorAll("[data-copy]").forEach(button => {
    const source = document.querySelector(button.dataset.copy);
    if (!navigator.clipboard || !source) return;
    button.hidden = false;
    let timer;
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(source.textContent);
        button.textContent = "Copied";
      } catch (error) {
        window.getSelection().selectAllChildren(source);
        button.textContent = "Select and copy";
      }
      clearTimeout(timer);
      timer = setTimeout(() => { button.textContent = "Copy"; }, 1800);
    });
  });
})();
