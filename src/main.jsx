import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import photoUrl from '../public-photo.jpg';
import videoUrl from '../public-video.mp4?url';
import songUrl from '../public-song.mpeg?url';
import './style.css';

// Customize these directly in code:
const EDITION_TITLE = 'GOLDEN HOUR · VISUAL EDITION';
const MEMORY_DATE = 'ALWAYS · DECEMBER 2026';

const LETTER = {
  greeting: 'For You,',
  body: 'I wanted to keep this moment somewhere it could never fade. Every time this song plays, I hope it reminds you how effortlessly you light up everything around you — even brighter than the sunset behind you.',
  signature: '— Always yours',
};

const CAPTIONS = [
  { start: 1.2, end: 7.5, text: "Out of every sunset I've ever seen…" },
  { start: 9.0, end: 15.5, text: 'you are still my favorite view.' },
  { start: 17.0, end: 23.5, text: "Some moments don't fade — they stay right here." },
  { start: 25.0, end: 30.0, text: 'Always, in every single beat.' },
];

const MOODS = [
  {
    name: 'Golden Hour',
    primary: '255, 185, 105',
    secondary: '225, 65, 90',
    accent: '255, 225, 180',
    filter: 'contrast(1.05) saturate(1.12)',
  },
  {
    name: 'Midnight Rose',
    primary: '240, 120, 165',
    secondary: '135, 65, 195',
    accent: '255, 205, 230',
    filter: 'contrast(1.07) saturate(1.16) hue-rotate(-6deg)',
  },
  {
    name: 'Champagne',
    primary: '245, 225, 190',
    secondary: '190, 155, 110',
    accent: '255, 248, 235',
    filter: 'contrast(1.08) saturate(0.88) sepia(0.12)',
  },
  {
    name: 'Velvet Noir',
    primary: '220, 225, 235',
    secondary: '215, 55, 85',
    accent: '245, 245, 250',
    filter: 'grayscale(0.55) contrast(1.12)',
  },
];

const WEATHERS = ['Sparkles', 'Rain', 'Starlight'];

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function App() {
  const bgCanvasRef = useRef(null);
  const cardRef = useRef(null);
  const audioRef = useRef(null);
  const videoRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const ripplesRef = useRef([]);
  const heartsRef = useRef([]);
  const trailRef = useRef([]);
  const beatRingsRef = useRef([]);
  const magicRef = useRef({ active: true, fireflies: [], petals: [], rain: [], stars: [] });
  const holdRef = useRef(false);
  const hoverPhotoRef = useRef(false);
  const moodIndexRef = useRef(0);
  const weatherIndexRef = useRef(0);
  const idleTimerRef = useRef(null);

  const audioStateRef = useRef({
    ctx: null,
    analyser: null,
    freqData: null,
    source: null,
    sourceCreated: false,
  });

  const [runId, setRunId] = useState(0);
  const [opened, setOpened] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState({ current: 0, duration: 0 });
  const [captionState, setCaptionState] = useState({ text: '', progress: 0 });
  const [uiVisible, setUiVisible] = useState(true);
  const [magicOn, setMagicOn] = useState(true);
  const [moodIndex, setMoodIndex] = useState(0);
  const [weatherIndex, setWeatherIndex] = useState(0);
  const [wallMode, setWallMode] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [isHoveringPhoto, setIsHoveringPhoto] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [viewMode, setViewMode] = useState('both'); // 'both' | 'photo' | 'video'
  const [videoMain, setVideoMain] = useState(false);

  const handleOpenGift = () => {
    if (opened) return;
    setOpened(true);
    setRunId((n) => n + 1);
    playAudio();
    videoRef.current?.play().catch(() => {});
  };

  const cycleViewMode = () => {
    setViewMode((prev) => (prev === 'both' ? 'photo' : prev === 'photo' ? 'video' : 'both'));
  };

  const cycleMood = () => {
    setMoodIndex((prev) => {
      const next = (prev + 1) % MOODS.length;
      moodIndexRef.current = next;
      return next;
    });
  };

  const cycleWeather = () => {
    setWeatherIndex((prev) => {
      const next = (prev + 1) % WEATHERS.length;
      weatherIndexRef.current = next;
      return next;
    });
  };

  const toggleMagic = () => {
    setMagicOn((prev) => {
      const next = !prev;
      magicRef.current.active = next;
      return next;
    });
  };

  const wakeUi = () => {
    setUiVisible(true);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => setUiVisible(false), 3200);
  };

  const ensureAudioGraph = () => {
    const audio = audioRef.current;
    const state = audioStateRef.current;
    if (!audio || state.sourceCreated) return;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.85;

    const source = ctx.createMediaElementSource(audio);
    source.connect(analyser);
    analyser.connect(ctx.destination);

    state.ctx = ctx;
    state.analyser = analyser;
    state.freqData = new Uint8Array(analyser.frequencyBinCount);
    state.source = source;
    state.sourceCreated = true;
  };

  const playAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    ensureAudioGraph();
    if (audioStateRef.current.ctx?.state === 'suspended') {
      audioStateRef.current.ctx.resume().catch(() => {});
    }
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.loop = true;
    audio.muted = isMuted;
    if (opened) playAudio();

    const onTime = () => {
      setProgress({
        current: audio.currentTime || 0,
        duration: audio.duration || 0,
      });
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onTime);

    wakeUi();

    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onTime);
    };
  }, [opened]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = isMuted;
  }, [isMuted]);

  const toggleSound = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      playAudio();
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  const handleReplay = () => {
    setRunId((n) => n + 1);
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = 0;
      if (audio.paused) playAudio();
    }
  };

  const handleSeek = (e) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
  };

  useEffect(() => {
    const onMove = (e) => {
      wakeUi();
      pointerRef.current = {
        x: (e.clientX / window.innerWidth - 0.5) * 2,
        y: (e.clientY / window.innerHeight - 0.5) * 2,
        active: true,
      };
      if (trailRef.current.length < 70) {
        trailRef.current.push({
          x: e.clientX + (Math.random() - 0.5) * 8,
          y: e.clientY + (Math.random() - 0.5) * 8,
          vy: -0.4 - Math.random() * 0.6,
          r: 1.2 + Math.random() * 1.8,
          life: 1,
        });
      }
      if (hoverPhotoRef.current && Math.random() < 0.28 && heartsRef.current.length < 40) {
        heartsRef.current.push({
          x: e.clientX + (Math.random() - 0.5) * 18,
          y: e.clientY + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 0.8,
          vy: -0.9 - Math.random() * 0.9,
          size: 5 + Math.random() * 5,
          life: 0.95,
        });
      }
    };
    const onLeave = () => {
      pointerRef.current.active = false;
    };
    const onClick = (e) => {
      wakeUi();
      if (e.target.closest('.dock') || e.target.closest('.mobile-drawer') || e.target.closest('button')) return;
      setMoreOpen(false);
      holdRef.current = true;
      setIsHolding(true);
      ripplesRef.current.push({ x: e.clientX, y: e.clientY, progress: 0 });
      for (let i = 0; i < 6; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
        const speed = 1.2 + Math.random() * 1.8;
        heartsRef.current.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 7 + Math.random() * 6,
          life: 1,
        });
      }
    };
    const onRelease = () => {
      holdRef.current = false;
      setIsHolding(false);
    };
    const onKey = (e) => {
      wakeUi();
      if (e.code === 'Space') {
        e.preventDefault();
        if (!opened) handleOpenGift();
        else toggleSound();
      } else if (e.key === 'r' || e.key === 'R') {
        handleReplay();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMagic();
      } else if (e.key === 'l' || e.key === 'L') {
        setLetterOpen((v) => !v);
      } else if (e.key === 'c' || e.key === 'C') {
        cycleMood();
      } else if (e.key === 'w' || e.key === 'W') {
        setWallMode((v) => !v);
      } else if (e.key === 'f' || e.key === 'F') {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerdown', onClick);
    window.addEventListener('pointerup', onRelease);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onClick);
      window.removeEventListener('pointerup', onRelease);
      window.removeEventListener('keydown', onKey);
    };
  }, [opened]);

  useEffect(() => {
    let rafId;
    let cancelled = false;

    const img = new Image();
    img.src = photoUrl;

    const start = () => {
      if (cancelled || !img.complete || !img.naturalWidth) return;
      const canvas = bgCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = vw * dpr;
      canvas.height = vh * dpr;
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bgCanvas = document.createElement('canvas');
      bgCanvas.width = vw;
      bgCanvas.height = vh;
      const bgCtx = bgCanvas.getContext('2d');
      const coverScale = Math.max(vw / img.naturalWidth, vh / img.naturalHeight) * 1.22;
      const bgW = img.naturalWidth * coverScale;
      const bgH = img.naturalHeight * coverScale;
      bgCtx.filter = 'blur(58px) brightness(0.34) saturate(1.38)';
      bgCtx.drawImage(img, (vw - bgW) / 2, (vh - bgH) / 2, bgW, bgH);

      const embers = Array.from({ length: 34 }, (_, i) => ({
        x: (((i * 73.13) % 100) / 100) * vw,
        y: (((i * 41.91) % 100) / 100) * vh,
        r: 1 + (i % 4) * 0.65,
        speed: 10 + (i % 5) * 4,
        phase: i * 0.85,
        crimson: i % 3 === 0,
      }));

      if (magicRef.current.fireflies.length === 0) {
        magicRef.current.fireflies = Array.from({ length: 40 }, (_, i) => ({
          x: Math.random() * vw,
          y: Math.random() * vh,
          vx: (Math.random() - 0.5) * 0.65,
          vy: -0.3 - Math.random() * 0.7,
          r: 1.4 + (i % 3) * 1.0,
          phase: Math.random() * Math.PI * 2,
          warm: i % 4 !== 0,
        }));
      }

      if (magicRef.current.petals.length === 0) {
        magicRef.current.petals = Array.from({ length: 16 }, (_, i) => ({
          x: Math.random() * vw,
          y: Math.random() * vh,
          vx: -0.35 + Math.random() * 0.7,
          vy: 0.45 + Math.random() * 0.65,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.025,
          size: 5 + (i % 4) * 2.2,
          phase: Math.random() * Math.PI * 2,
        }));
      }

      if (magicRef.current.rain.length === 0) {
        magicRef.current.rain = Array.from({ length: 65 }, () => ({
          x: Math.random() * vw,
          y: Math.random() * vh,
          len: 14 + Math.random() * 18,
          speed: 7 + Math.random() * 6,
        }));
      }

      if (magicRef.current.stars.length === 0) {
        magicRef.current.stars = Array.from({ length: 85 }, () => ({
          x: Math.random() * vw,
          y: Math.random() * vh,
          r: 0.7 + Math.random() * 1.5,
          phase: Math.random() * Math.PI * 2,
        }));
      }

      const startTime = performance.now();
      let bassAvg = 0;
      let beatFlash = 0;
      let lastBeatTime = 0;
      let smoothTiltX = 0;
      let smoothTiltY = 0;
      let spotlightMix = 0;
      let lastCapKey = '';
      const shootingStars = [];
      let nextStarTime = 2200;

      const sampleAudio = (now) => {
        const { analyser, freqData } = audioStateRef.current;
        const audio = audioRef.current;
        if (!analyser || !freqData || !audio || audio.paused) {
          beatFlash *= 0.9;
          return { bass: 0, mid: 0, treble: 0, beat: beatFlash, bins: null };
        }

        analyser.getByteFrequencyData(freqData);
        let bassSum = 0;
        for (let i = 0; i < 6; i++) bassSum += freqData[i];
        const bass = bassSum / (6 * 255);

        let midSum = 0;
        for (let i = 6; i < 28; i++) midSum += freqData[i];
        const mid = midSum / (22 * 255);

        let trebleSum = 0;
        for (let i = 28; i < 70; i++) trebleSum += freqData[i];
        const treble = trebleSum / (42 * 255);

        bassAvg = bassAvg * 0.92 + bass * 0.08;
        if (bass > bassAvg * 1.22 && bass > 0.32 && now - lastBeatTime > 300) {
          beatFlash = 1;
          lastBeatTime = now;
          if (beatRingsRef.current.length < 4) {
            beatRingsRef.current.push({ progress: 0 });
          }
        } else {
          beatFlash *= 0.88;
        }

        return { bass, mid, treble, beat: beatFlash, bins: freqData };
      };

      const render = (now) => {
        if (cancelled) return;
        const elapsed = now - startTime;
        const sec = elapsed / 1000;
        const cycleSec = sec % 30;
        const { bass, mid, treble, beat, bins } = sampleAudio(now);
        const mood = MOODS[moodIndexRef.current];
        const weather = WEATHERS[weatherIndexRef.current];

        spotlightMix += ((holdRef.current ? 1 : 0) - spotlightMix) * 0.07;

        const activeCap = CAPTIONS.find((c) => cycleSec >= c.start && cycleSec <= c.end);
        const capText = activeCap ? activeCap.text : '';
        const capProg = activeCap
          ? Math.min(1, Math.max(0, (cycleSec - activeCap.start) / (activeCap.end - activeCap.start - 0.8)))
          : 0;
        const capKey = `${capText}|${Math.round(capProg * 40)}`;
        if (capKey !== lastCapKey) {
          lastCapKey = capKey;
          setCaptionState({ text: capText, progress: capProg });
        }

        ctx.fillStyle = '#060405';
        ctx.fillRect(0, 0, vw, vh);

        const bgZoom = 1 + bass * 0.04 + Math.sin(sec * 0.28) * 0.014;
        ctx.save();
        ctx.globalAlpha = (0.86 + mid * 0.14) * (1 - spotlightMix * 0.55);
        ctx.translate(vw / 2, vh / 2);
        ctx.scale(bgZoom, bgZoom);
        ctx.drawImage(bgCanvas, -vw / 2, -vh / 2, vw, vh);
        ctx.restore();

        // Shooting stars
        if (elapsed > nextStarTime) {
          nextStarTime = elapsed + 3800 + Math.random() * 4500;
          shootingStars.push({
            x: vw * (0.15 + Math.random() * 0.5),
            y: vh * (0.05 + Math.random() * 0.25),
            vx: 7 + Math.random() * 5,
            vy: 3 + Math.random() * 2.5,
            life: 1,
          });
        }
        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const st = shootingStars[i];
          st.x += st.vx;
          st.y += st.vy;
          st.life -= 0.025;
          if (st.life <= 0) {
            shootingStars.splice(i, 1);
            continue;
          }
          const grad = ctx.createLinearGradient(
            st.x,
            st.y,
            st.x - st.vx * 10,
            st.y - st.vy * 10
          );
          grad.addColorStop(0, `rgba(${mood.accent}, ${st.life * 0.8})`);
          grad.addColorStop(1, `rgba(${mood.accent}, 0)`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(st.x, st.y);
          ctx.lineTo(st.x - st.vx * 10, st.y - st.vy * 10);
          ctx.stroke();
        }

        // Volumetric sunbeams
        const rayAlpha = (0.03 + mid * 0.065 + beat * 0.035) * (1 + spotlightMix * 0.4);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let r = 0; r < 3; r++) {
          const angle = -0.32 + r * 0.24 + Math.sin(sec * 0.2 + r) * 0.035;
          ctx.save();
          ctx.translate(vw * 0.4, -vh * 0.12);
          ctx.rotate(angle);
          const rayGrad = ctx.createLinearGradient(0, 0, 0, vh * 1.25);
          rayGrad.addColorStop(0, `rgba(${mood.primary}, ${rayAlpha})`);
          rayGrad.addColorStop(1, `rgba(${mood.primary}, 0)`);
          ctx.fillStyle = rayGrad;
          ctx.fillRect(-65, 0, 130, vh * 1.25);
          ctx.restore();
        }
        ctx.restore();

        // Warm radial aura
        const auraR = Math.max(vw, vh) * (0.5 + spotlightMix * 0.1);
        const auraGrad = ctx.createRadialGradient(vw / 2, vh / 2, 20, vw / 2, vh / 2, auraR);
        auraGrad.addColorStop(
          0,
          `rgba(${mood.primary}, ${0.12 + mid * 0.2 + beat * 0.14 + spotlightMix * 0.16})`
        );
        auraGrad.addColorStop(0.55, `rgba(${mood.secondary}, ${0.06 + bass * 0.12})`);
        auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = auraGrad;
        ctx.fillRect(0, 0, vw, vh);

        // Beat-synced expanding halo ring around the portrait frame
        if (cardRef.current) {
          const rect = cardRef.current.getBoundingClientRect();
          const bRings = beatRingsRef.current;
          for (let i = bRings.length - 1; i >= 0; i--) {
            const br = bRings[i];
            br.progress += 0.025;
            if (br.progress >= 1) {
              bRings.splice(i, 1);
              continue;
            }
            const exp = br.progress * 38;
            ctx.strokeStyle = `rgba(${mood.accent}, ${(1 - br.progress) * 0.34})`;
            ctx.lineWidth = 1.4 * (1 - br.progress * 0.5);
            roundRectPath(
              ctx,
              rect.left - exp,
              rect.top - exp,
              rect.width + exp * 2,
              rect.height + exp * 2,
              20 + exp * 0.4
            );
            ctx.stroke();
          }
        }

        // Weather overlay
        if (weather === 'Rain') {
          const drops = magicRef.current.rain;
          ctx.strokeStyle = `rgba(${mood.accent}, 0.22)`;
          ctx.lineWidth = 1;
          for (let i = 0; i < drops.length; i++) {
            const d = drops[i];
            d.x -= d.speed * 0.22;
            d.y += d.speed;
            if (d.y > vh + 20) {
              d.y = -20;
              d.x = Math.random() * (vw + 100);
            }
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x - d.len * 0.22, d.y + d.len);
            ctx.stroke();
          }
        } else if (weather === 'Starlight') {
          const starField = magicRef.current.stars;
          for (let i = 0; i < starField.length; i++) {
            const s = starField[i];
            const tw = 0.2 + 0.8 * Math.abs(Math.sin(sec * 1.8 + s.phase));
            ctx.fillStyle = `rgba(${mood.accent}, ${tw * (0.45 + treble * 0.4)})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r + beat * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          for (let i = 0; i < embers.length; i++) {
            const e = embers[i];
            const py = (((e.y - sec * e.speed) % vh) + vh) % vh;
            const px = e.x + Math.sin(sec * 0.85 + e.phase) * 14;
            const alpha = 0.1 + treble * 0.28 + beat * 0.14;
            ctx.fillStyle = e.crimson
              ? `rgba(${mood.secondary}, ${alpha})`
              : `rgba(${mood.accent}, ${alpha})`;
            ctx.beginPath();
            ctx.arc(px, py, e.r + beat * 0.7, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Magic Mode: Swirling fireflies + gentle drifting rose petals
        if (magicRef.current.active) {
          const flies = magicRef.current.fireflies;
          for (let i = 0; i < flies.length; i++) {
            const f = flies[i];
            f.x += f.vx + Math.sin(sec * 1.4 + f.phase) * 0.65;
            f.y += f.vy - bass * 0.8;
            if (f.y < -20) f.y = vh + 20;
            if (f.x < -20) f.x = vw + 20;
            if (f.x > vw + 20) f.x = -20;

            const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(sec * 2.2 + f.phase));
            const glowR = f.r * (3.5 + beat * 3);
            const fGrad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, glowR);
            const col = f.warm ? mood.accent : mood.secondary;
            fGrad.addColorStop(0, `rgba(${col}, ${twinkle * 0.85})`);
            fGrad.addColorStop(1, `rgba(${col}, 0)`);
            ctx.fillStyle = fGrad;
            ctx.beginPath();
            ctx.arc(f.x, f.y, glowR, 0, Math.PI * 2);
            ctx.fill();
          }

          const petals = magicRef.current.petals;
          for (let i = 0; i < petals.length; i++) {
            const p = petals[i];
            p.x += p.vx + Math.sin(sec * 0.9 + p.phase) * 0.45;
            p.y += p.vy + bass * 0.35;
            p.rot += p.vRot;
            if (p.y > vh + 20) {
              p.y = -20;
              p.x = Math.random() * vw;
            }
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = `rgba(${mood.secondary}, 0.32)`;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // Interactive click ripples
        const ripples = ripplesRef.current;
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.progress += 0.024;
          if (rp.progress >= 1) {
            ripples.splice(i, 1);
            continue;
          }
          const rRadius = rp.progress * 260;
          ctx.strokeStyle = `rgba(${mood.accent}, ${(1 - rp.progress) * 0.5})`;
          ctx.lineWidth = 1.8 * (1 - rp.progress * 0.5);
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rRadius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Floating mini-hearts
        const hearts = heartsRef.current;
        for (let i = hearts.length - 1; i >= 0; i--) {
          const h = hearts[i];
          h.x += h.vx;
          h.y += h.vy;
          h.vy -= 0.02;
          h.life -= 0.018;
          if (h.life <= 0) {
            hearts.splice(i, 1);
            continue;
          }
          const s = h.size * (0.7 + h.life * 0.3);
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.globalAlpha = h.life * 0.88;
          ctx.fillStyle = '#ff4d6d';
          ctx.beginPath();
          ctx.moveTo(0, s * 0.35);
          ctx.bezierCurveTo(-s * 0.6, -s * 0.2, -s * 0.55, -s * 0.75, 0, -s * 0.35);
          ctx.bezierCurveTo(s * 0.55, -s * 0.75, s * 0.6, -s * 0.2, 0, s * 0.35);
          ctx.fill();
          ctx.restore();
        }

        // Stardust cursor trail
        const trail = trailRef.current;
        for (let i = trail.length - 1; i >= 0; i--) {
          const pt = trail[i];
          pt.y += pt.vy;
          pt.life -= 0.025;
          if (pt.life <= 0) {
            trail.splice(i, 1);
            continue;
          }
          ctx.fillStyle = `rgba(${mood.accent}, ${pt.life * 0.65})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r * pt.life, 0, Math.PI * 2);
          ctx.fill();
        }

        // Flowing dual-curve soundwave
        const wavePoints = 48;
        for (let layer = 0; layer < 2; layer++) {
          ctx.beginPath();
          const baseY = vh * 0.87 + layer * 7;
          for (let i = 0; i <= wavePoints; i++) {
            const x = (i / wavePoints) * vw;
            const norm = i / wavePoints;
            const env = Math.sin(norm * Math.PI);
            const binVal = bins ? bins[Math.min(50, i + layer * 6)] / 255 : 0.06;
            const yOffset =
              Math.sin(norm * 8 + sec * (2 + layer * 0.6)) *
              (6 + binVal * 38 + bass * 16) *
              env;
            if (i === 0) ctx.moveTo(x, baseY + yOffset);
            else ctx.lineTo(x, baseY + yOffset);
          }
          ctx.strokeStyle =
            layer === 0
              ? `rgba(${mood.accent}, ${0.2 + mid * 0.32})`
              : `rgba(${mood.secondary}, ${0.16 + bass * 0.28})`;
          ctx.lineWidth = layer === 0 ? 1.6 : 1.1;
          ctx.stroke();
        }

        // Gentle 3D tilt + beat micro-zoom
        const targetX = pointerRef.current.active
          ? -pointerRef.current.y * 3
          : Math.sin(sec * 0.5) * 1.8;
        const targetY = pointerRef.current.active
          ? pointerRef.current.x * 4
          : Math.cos(sec * 0.38) * 2.5;

        smoothTiltX += (targetX - smoothTiltX) * 0.08;
        smoothTiltY += (targetY - smoothTiltY) * 0.08;

        const chorusZoom = 1 + mid * 0.025;
        const cardScale = chorusZoom * (1 + bass * 0.018 + beat * 0.01);

        if (cardRef.current) {
          cardRef.current.style.transform = `perspective(1400px) rotateX(${smoothTiltX.toFixed(
            2
          )}deg) rotateY(${smoothTiltY.toFixed(2)}deg) scale(${cardScale.toFixed(4)})`;
          cardRef.current.style.setProperty('--beat-glow', (0.16 + beat * 0.28).toFixed(3));
          cardRef.current.style.setProperty('--sheen-x', `${(50 + smoothTiltY * 6).toFixed(1)}%`);
          cardRef.current.style.setProperty('--sheen-y', `${(35 - smoothTiltX * 6).toFixed(1)}%`);
        }

        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);
    };

    img.onload = start;
    window.addEventListener('resize', start);

    return () => {
      cancelled = true;
      window.removeEventListener('resize', start);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [runId]);

  const pct = progress.duration > 0 ? (progress.current / progress.duration) * 100 : 0;
  const words = captionState.text ? captionState.text.split(' ') : [];
  const litWords = Math.ceil(captionState.progress * words.length);

  return (
    <main className="fullscreen-page">
      <canvas ref={bgCanvasRef} className="fullscreen-canvas" />
      <div className="film-grain" />

      {wallMode && (
        <div className="memory-wall" aria-hidden="true">
          <div className="polaroid p-1">
            <img src={photoUrl} alt="" />
          </div>
          <div className="polaroid p-2">
            <img src={photoUrl} alt="" />
          </div>
          <div className="polaroid p-3">
            <img src={photoUrl} alt="" />
          </div>
        </div>
      )}

      <div className="stage-center">
        <div className="edition-tag">{EDITION_TITLE}</div>

        <div
          key={runId}
          ref={cardRef}
          className={`dual-stage mode-${viewMode} ${isHolding ? 'holding' : ''} ${
            isHoveringPhoto ? 'hovered' : ''
          }`}
          onPointerEnter={() => {
            hoverPhotoRef.current = true;
            setIsHoveringPhoto(true);
          }}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const hx = ((e.clientX - rect.left) / rect.width) * 100;
            const hy = ((e.clientY - rect.top) / rect.height) * 100;
            e.currentTarget.style.setProperty('--hover-x', `${hx.toFixed(1)}%`);
            e.currentTarget.style.setProperty('--hover-y', `${hy.toFixed(1)}%`);
          }}
          onPointerLeave={() => {
            hoverPhotoRef.current = false;
            setIsHoveringPhoto(false);
          }}
        >
          {(viewMode === 'both' || viewMode === 'photo') && (
            <div
              className={`gallery-frame ${
                viewMode === 'both' && videoMain ? 'pip-frame' : 'main-frame'
              }`}
              onClick={() => {
                if (viewMode === 'both' && videoMain) setVideoMain(false);
              }}
            >
              <div className="portrait-mat">
                <img
                  src={photoUrl}
                  alt="Portrait"
                  className="portrait-img"
                  style={{ filter: MOODS[moodIndex].filter }}
                />
                <div className="hover-spotlight" />
                <div className="hover-badge">♥ Feel the Moment</div>
                <div className="shutter shutter-1" />
                <div className="shutter shutter-2" />
                <div className="shutter shutter-3" />
                <div className="glass-highlight" />
              </div>
            </div>
          )}

          {(viewMode === 'both' || viewMode === 'video') && (
            <div
              className={`gallery-frame ${
                viewMode === 'both' && !videoMain ? 'pip-frame' : 'main-frame'
              }`}
              onClick={() => {
                if (viewMode === 'both' && !videoMain) setVideoMain(true);
              }}
            >
              <div className="portrait-mat">
                <video
                  ref={videoRef}
                  src={videoUrl}
                  className="portrait-img"
                  style={{ filter: MOODS[moodIndex].filter }}
                  autoPlay
                  loop
                  muted
                  playsInline
                />
                <div className="hover-spotlight" />
                <div className="shutter shutter-1" />
                <div className="shutter shutter-2" />
                <div className="shutter shutter-3" />
                <div className="glass-highlight" />
              </div>
            </div>
          )}
        </div>

        <div className={`poetic-caption ${captionState.text ? 'visible' : ''}`}>
          {words.map((w, idx) => (
            <span key={idx} className={idx < litWords ? 'word lit' : 'word'}>
              {w}{' '}
            </span>
          ))}
        </div>

        <div className="date-stamp">{MEMORY_DATE}</div>
      </div>

      {!opened && (
        <div className="intro-gate" onClick={handleOpenGift}>
          <div className="intro-heart">♥</div>
          <p className="intro-text">I made something for you…</p>
          <span className="intro-sub">Tap anywhere to open</span>
        </div>
      )}

      {letterOpen && (
        <div className="letter-backdrop" onClick={() => setLetterOpen(false)}>
          <div className="letter-card" onClick={(e) => e.stopPropagation()}>
            <button className="letter-close" onClick={() => setLetterOpen(false)}>
              ✕
            </button>
            <div className="letter-greeting">{LETTER.greeting}</div>
            <p className="letter-body">{LETTER.body}</p>
            <div className="letter-footer">
              <span className="letter-sign">{LETTER.signature}</span>
            </div>
          </div>
        </div>
      )}

      <audio ref={audioRef} src={songUrl} loop autoPlay preload="auto" />

      {moreOpen && (
        <div className="mobile-drawer" onClick={(e) => e.stopPropagation()}>
          <button className="drawer-btn" onClick={cycleViewMode}>
            View: {viewMode === 'both' ? 'Photo + Video' : viewMode === 'photo' ? 'Photo Only' : 'Video Only'}
          </button>
          <button className="drawer-btn" onClick={cycleMood}>
            Mood: {MOODS[moodIndex].name}
          </button>
          <button className="drawer-btn" onClick={cycleWeather}>
            Sky: {WEATHERS[weatherIndex]}
          </button>
          <button
            className={`drawer-btn ${wallMode ? 'active' : ''}`}
            onClick={() => setWallMode((v) => !v)}
          >
            {wallMode ? '✓ Wall On' : 'Memory Wall'}
          </button>
          <button
            className={`drawer-btn ${magicOn ? 'active' : ''}`}
            onClick={toggleMagic}
          >
            {magicOn ? '✦ Magic On' : '✦ Magic Off'}
          </button>
        </div>
      )}

      <div className={`dock ${uiVisible || moreOpen ? 'visible' : 'hidden'}`}>
        <img
          src={photoUrl}
          alt=""
          className={`dock-thumb ${isPlaying ? 'spinning' : ''}`}
        />
        <button className="dock-icon" onClick={toggleSound} title="Play / Pause (Space)">
          {isPlaying ? '❚❚' : '▶'}
        </button>

        <div className="dock-progress">
          <div className="dock-bar" onClick={handleSeek} title="Click to seek">
            <div className="dock-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="dock-time">
            {formatTime(progress.current)} / {formatTime(progress.duration)}
          </span>
        </div>

        <button
          className="dock-icon"
          onClick={() => setIsMuted((m) => !m)}
          title={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted ? '✕' : '♪'}
        </button>

        <div className="dock-sep" />

        <button
          className={`dock-btn ${letterOpen ? 'active' : ''}`}
          onClick={() => setLetterOpen((v) => !v)}
          title="Read Note (L)"
        >
          ✉ Note
        </button>
        <button className="dock-btn" onClick={handleReplay} title="Replay (R)">
          ↻
        </button>

        <button className="dock-btn desktop-only" onClick={cycleViewMode} title="Switch Photo / Video / Both">
          {viewMode === 'both' ? 'Photo + Video' : viewMode === 'photo' ? 'Photo' : 'Video'}
        </button>
        <button className="dock-btn desktop-only" onClick={cycleMood} title="Switch Mood (C)">
          {MOODS[moodIndex].name}
        </button>
        <button className="dock-btn desktop-only" onClick={cycleWeather} title="Switch Atmosphere">
          {WEATHERS[weatherIndex]}
        </button>
        <button
          className={`dock-btn desktop-only ${wallMode ? 'active' : ''}`}
          onClick={() => setWallMode((v) => !v)}
          title="Memory Wall (W)"
        >
          Wall
        </button>
        <button
          className={`dock-btn desktop-only ${magicOn ? 'active' : ''}`}
          onClick={toggleMagic}
          title="Fireflies & Petals (M)"
        >
          ✦ Magic
        </button>

        <button
          className={`dock-btn mobile-only ${moreOpen ? 'active' : ''}`}
          onClick={() => setMoreOpen((v) => !v)}
          aria-label="More options"
        >
          ⋯
        </button>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
