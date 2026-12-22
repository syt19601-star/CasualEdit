const videoInput = document.getElementById('videoInput');
const videoPreview = document.getElementById('videoPreview');
const uploadZone = document.getElementById('uploadZone');
const timelineBar = document.getElementById('timelineBar');
const editorTools = document.getElementById('editorTools');

const rangeStart = document.getElementById('rangeStart');
const rangeEnd = document.getElementById('rangeEnd');
const numStart = document.getElementById('numStart');
const numEnd = document.getElementById('numEnd');

let currentVideoFile = null;
let ffmpegInstance = null;

videoInput.addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (!file) return;
  currentVideoFile = file;

  videoPreview.src = URL.createObjectURL(file);
  videoPreview.style.display = 'block';
  uploadZone.style.display = 'none';
  timelineBar.style.display = 'block';
  editorTools.style.display = 'flex';

  videoPreview.onloadedmetadata = function() {
    const dur = parseFloat(videoPreview.duration.toFixed(1)) || 10;
    document.getElementById('lblDuration').innerText = dur;
    rangeStart.max = dur;
    rangeEnd.max = dur;
    rangeEnd.value = dur;
    numStart.max = dur;
    numEnd.max = dur;
    numStart.value = 0;
    numEnd.value = dur;
    document.getElementById('lblEnd').innerText = dur;
  };
});

function openTab(evt, tabId) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  evt.currentTarget.classList.add('active');
}
function syncTrim(start, end) {
  const maxDur = videoPreview.duration || 100;
  start = Math.max(0, parseFloat(start) || 0);
  end = Math.min(maxDur, parseFloat(end) || maxDur);
  if (start >= end) start = Math.max(0, end - 0.5);

  rangeStart.value = start;
  numStart.value = start;
  rangeEnd.value = end;
  numEnd.value = end;

  document.getElementById('lblStart').innerText = start.toFixed(1);
  document.getElementById('lblEnd').innerText = end.toFixed(1);
  videoPreview.currentTime = start;
}

rangeStart.addEventListener('input', () => syncTrim(rangeStart.value, rangeEnd.value));
rangeEnd.addEventListener('input', () => syncTrim(rangeStart.value, rangeEnd.value));
numStart.addEventListener('change', () => syncTrim(numStart.value, numEnd.value));
numEnd.addEventListener('change', () => syncTrim(numStart.value, numEnd.value));

document.getElementById('autoSilence').addEventListener('change', (e) => {
  document.getElementById('silenceSettings').style.display = e.target.checked ? 'block' : 'none';
});
document.getElementById('silenceDb').addEventListener('input', (e) => {
  document.getElementById('dbVal').innerText = e.target.value;
});

const overlayText = document.getElementById('overlayText');
const textColor = document.getElementById('textColor');
const textSize = document.getElementById('textSize');
const textPos = document.getElementById('textPos');
const textPreviewOverlay = document.getElementById('textPreviewOverlay');

function updateLiveText() {
  textPreviewOverlay.innerText = overlayText.value;
  textPreviewOverlay.style.color = textColor.value;
  textPreviewOverlay.style.fontSize = (textSize.value * 0.6) + 'px';
  textPreviewOverlay.style.top = 'auto';
  textPreviewOverlay.style.bottom = 'auto';
  if (textPos.value === 'top') textPreviewOverlay.style.top = '15px';
  else if (textPos.value === 'center') textPreviewOverlay.style.top = '45%';
  else textPreviewOverlay.style.bottom = '45px';
}
[overlayText, textColor, textSize, textPos].forEach(el => el.addEventListener('input', updateLiveText));

const brightness = document.getElementById('brightness');
const contrast = document.getElementById('contrast');
const saturation = document.getElementById('saturation');
const videoSpeed = document.getElementById('videoSpeed');
const audioVolume = document.getElementById('audioVolume');

function updateLiveFilters() {
  document.getElementById('brightVal').innerText = brightness.value;
  document.getElementById('contrastVal').innerText = contrast.value;
  document.getElementById('satVal').innerText = saturation.value;
  const b = 1 + parseFloat(brightness.value);
  videoPreview.style.filter = `brightness(${b}) contrast(${contrast.value}) saturate(${saturation.value})`;
}
[brightness, contrast, saturation].forEach(el => el.addEventListener('input', updateLiveFilters));

videoSpeed.addEventListener('input', () => {
  document.getElementById('speedVal').innerText = videoSpeed.value;
  videoPreview.playbackRate = parseFloat(videoSpeed.value);
});

audioVolume.addEventListener('input', () => {
  document.getElementById('volVal').innerText = audioVolume.value;
  videoPreview.volume = Math.min(1, audioVolume.value / 100);
});
async function createTextImageBlob(text, color, size, width, height, position) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.font = `bold ${size}px sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 8;
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'black';

  let y = height - 60;
  if (position === 'top') y = parseInt(size) + 40;
  else if (position === 'center') y = height / 2;

  ctx.strokeText(text, width / 2, y);
  ctx.fillText(text, width / 2, y);

  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}


async function loadEngine(statusMsg) {
  if (!window.FFmpeg) {
    throw new Error("تعذر تحميل المحرك، تأكد من اتصال الإنترنت وأعد تحديث الصفحة.");
  }
  if (!ffmpegInstance) {
    const { createFFmpeg } = window.FFmpeg;
    const base = "https://unpkg.com";
    ffmpegInstance = createFFmpeg({
      log: true,
      mainName: 'main',
      corePath: base + "core-st@0.11.1/dist/ffmpeg-core.js",
      progress: ({ ratio }) => {
        if (ratio >= 0 && ratio <= 1) {
          const pct = Math.round(ratio * 100);
          document.getElementById('progressBar').style.width = pct + '%';
          statusMsg.innerText = `⚙️ جاري المعالجة: ${pct}%`;
        }
      }
    });
  }
  if (!ffmpegInstance.isLoaded()) {
    await ffmpegInstance.load();
  }
}

document.getElementById('extractAudioBtn').addEventListener('click', async () => {
  if (!currentVideoFile) return;
  const statusMsg = document.getElementById('statusMsg');
  const progressBox = document.getElementById('progressBox');
  progressBox.style.display = 'block';
  statusMsg.innerText = '⏳ جاري تحضير استخراج الصوت...';
  try {
    await loadEngine(statusMsg);
    const { fetchFile } = window.FFmpeg;
    ffmpegInstance.FS('writeFile', 'in.mp4', await fetchFile(currentVideoFile));
    await ffmpegInstance.run('-i', 'in.mp4', '-vn', '-acodec', 'libmp3lame', '-q:a', '2', 'audio.mp3');
    const data = ffmpegInstance.FS('readFile', 'audio.mp3');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data.buffer], { type: 'audio/mp3' }));
    a.download = `CasualEdit_Audio_${Date.now()}.mp3`;
    a.click();
    statusMsg.innerText = '✅ تم استخراج الصوت MP3 بنجاح!';
  } catch (e) {
    statusMsg.innerText = '❌ ' + e.message;
  }
});

document.getElementById('renderBtn').addEventListener('click', async () => {
  if (!currentVideoFile) return;
  const btn = document.getElementById('renderBtn');
  const statusMsg = document.getElementById('statusMsg');
  const progressBox = document.getElementById('progressBox');

  btn.disabled = true;
  progressBox.style.display = 'block';
  statusMsg.innerText = '⏳ جاري تشغيل محرك Casual Edit Pro...';

  try {
    await loadEngine(statusMsg);
    const { fetchFile } = window.FFmpeg;
    statusMsg.innerText = '📂 جاري تجهيز الفيديو والطبقات...';
    ffmpegInstance.FS('writeFile', 'input.mp4', await fetchFile(currentVideoFile));

    const bgAudio = document.getElementById('bgAudioInput').files[0];
    if (bgAudio) ffmpegInstance.FS('writeFile', 'bg.mp3', await fetchFile(bgAudio));

    const logoFile = document.getElementById('logoInput').files[0];
    if (logoFile) ffmpegInstance.FS('writeFile', 'logo.png', await fetchFile(logoFile));

    const hasText = overlayText.value.trim().length > 0;
    if (hasText) {
      const w = videoPreview.videoWidth || 1280;
      const h = videoPreview.videoHeight || 720;
      const blob = await createTextImageBlob(overlayText.value.trim(), textColor.value, textSize.value, w, h, textPos.value);
      ffmpegInstance.FS('writeFile', 'text.png', await fetchFile(blob));
    }

    const start = parseFloat(numStart.value) || 0;
    const end = parseFloat(numEnd.value) || videoPreview.duration;
    const dur = Math.max(0.5, end - start);
    const speed = parseFloat(videoSpeed.value);
    const vol = parseInt(audioVolume.value) / 100;
    const vfx = document.getElementById('vfxPreset').value;
    const crf = document.getElementById('exportQuality').value;

    let args = ['-ss', `${start}`, '-to', `${end}`, '-i', 'input.mp4'];
    let idx = 1, textIdx = -1, logoIdx = -1, bgIdx = -1;

    if (hasText) { args.push('-i', 'text.png'); textIdx = idx++; }
    if (logoFile) { args.push('-i', 'logo.png'); logoIdx = idx++; }
    if (bgAudio) { args.push('-i', 'bg.mp3'); bgIdx = idx++; }

    let vf = [];
    if (speed !== 1.0) vf.push(`setpts=${(1 / speed).toFixed(2)}*PTS`);
    if (brightness.value != 0 || contrast.value != 1 || saturation.value != 1) {
      vf.push(`eq=brightness=${brightness.value}:contrast=${contrast.value}:saturation=${saturation.value}`);
    }
    if (vfx === 'fade') vf.push(`fade=t=in:st=0:d=0.8,fade=t=out:st=${Math.max(0, (dur/speed)-0.8)}:d=0.8`);
    else if (vfx === 'zoom') vf.push(`zoompan=z='min(zoom+0.0015,1.25)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1280x720`);
    else if (vfx === 'vintage') vf.push(`curves=vintage`);
    else if (vfx === 'sharpen') vf.push(`unsharp=5:5:1.2:5:5:0.0`);

    const tr = document.getElementById('transformVideo').value;
    if (tr === 'hflip') vf.push('hflip');
    else if (tr === '90') vf.push('transpose=1');
    else if (tr === '180') vf.push('transpose=2,transpose=2');

    const asp = document.getElementById('aspectRatio').value;
    if (asp === '9:16') vf.push('scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2');
    else if (asp === '16:9') vf.push('scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2');
    else if (asp === '1:1') vf.push('scale=1080:1080:force_original_aspect_ratio=decrease,pad=1080:1080:(ow-iw)/2:(oh-ih)/2');

    let af = [];
    if (document.getElementById('autoSilence').checked) {
      const db = document.getElementById('silenceDb').value;
      af.push(`silenceremove=start_periods=1:start_duration=0.2:start_threshold=${db}dB:stop_periods=-1:stop_duration=0.3:stop_threshold=${db}dB`);
    }
    if (vfx === 'fade') af.push(`afade=t=in:st=0:d=0.8,afade=t=out:st=${Math.max(0, (dur/speed)-0.8)}:d=0.8`);
    if (speed !== 1.0) af.push(`atempo=${speed}`);
    if (vol !== 1.0) af.push(`volume=${vol}`);

    let fc = [], lastV = '0:v', lastA = '0:a';
    if (vf.length > 0) { fc.push(`[0:v]${vf.join(',')}[v1]`); lastV = 'v1'; }
    if (logoFile) {
      fc.push(`[${logoIdx}:v]scale=120:-1[lg];[${lastV}][lg]overlay=20:20[v2]`);
      lastV = 'v2';
    }
    if (hasText) { fc.push(`[${lastV}][${textIdx}:v]overlay=0:0[vout]`); lastV = 'vout'; }

    if (af.length > 0) { fc.push(`[0:a]${af.join(',')}[a1]`); lastA = 'a1'; }
    if (bgAudio) { fc.push(`[${lastA}][${bgIdx}:a]amix=inputs=2:duration=first[aout]`); lastA = 'aout'; }

    if (fc.length > 0) {
      args.push('-filter_complex', fc.join(';'));
      args.push('-map', lastV.includes(':') ? lastV : `[${lastV}]`);
      args.push('-map', lastA.includes(':') ? lastA : `[${lastA}]`);
    }

    args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-crf', crf, '-c:a', 'aac', 'out.mp4');
    statusMsg.innerText = '🎬 جاري تصدير الفيديو الاحترافي...';
    await ffmpegInstance.run(...args);

    const data = ffmpegInstance.FS('readFile', 'out.mp4');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data.buffer], { type: 'video/mp4' }));
    a.download = `CasualEdit_Pro_${Date.now()}.mp4`;
    a.click();
    statusMsg.innerText = '✅ تم التصدير بنجاح بدون علامة مائية إجبارية!';
  } catch (err) {
    console.error(err);
    statusMsg.innerText = '❌ خطأ: ' + err.message;
  } finally {
    btn.disabled = false;
  }
});
