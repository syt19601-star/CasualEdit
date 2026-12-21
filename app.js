let ffmpeg = null;
let fetchFile = null;

function initFFmpeg() {
    if (window.FFmpeg) {
        ffmpeg = window.FFmpeg.createFFmpeg({
            log: true,
            corePath: 'https://unpkg.com',
            progress: ({ ratio }) => {
                if (ratio >= 0 && ratio <= 1) {
                    const pct = Math.round(ratio * 100);
                    document.getElementById('progressBar').style.width = pct + '%';
                    document.getElementById('statusMsg').innerText = `⚙️ جاري المعالجة: ${pct}%`;
                }
            }
        });
        fetchFile = window.FFmpeg.fetchFile;
    }
}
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

// التنقل بين التبويبات
window.openTab = function(tabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    event.currentTarget.classList.add('active');
};

// استيراد الفيديو
videoInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    currentVideoFile = file;

    videoPreview.src = URL.createObjectURL(file);
    videoPreview.style.display = 'block';
    uploadZone.style.display = 'none';
    timelineBar.style.display = 'block';
    editorTools.style.display = 'flex';

    videoPreview.onloadedmetadata = () => {
        const dur = parseFloat(videoPreview.duration.toFixed(1));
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

// مزامنة شريط القص
function syncTrim(start, end) {
    start = Math.max(0, parseFloat(start) || 0);
    end = Math.min(videoPreview.duration, parseFloat(end) || videoPreview.duration);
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

// إعدادات الصمت
document.getElementById('autoSilence').addEventListener('change', (e) => {
    document.getElementById('silenceSettings').style.display = e.target.checked ? 'block' : 'none';
});
document.getElementById('silenceDb').addEventListener('input', (e) => {
    document.getElementById('dbVal').innerText = e.target.value;
});

// المعاينة الحية للنصوص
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

// المعاينة الحية للألوان والسرعة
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

// تحويل النص العربي لصورة شفافة لدمجها بدقة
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

// التصدير النهائي
document.getElementById('renderBtn').addEventListener('click', async () => {
    if (!currentVideoFile) return;

    const btn = document.getElementById('renderBtn');
    const statusMsg = document.getElementById('statusMsg');
    const progressBox = document.getElementById('progressBox');
    
    btn.disabled = true;
    progressBox.style.display = 'block';
    statusMsg.innerText = '⏳ جاري تهيئة محرك FFmpeg...';

    try {
        initFFmpeg(); if (!ffmpeg) { alert("جاري تحميل المحرك، حاول بعد ثوانٍ"); btn.disabled = false; return; } if (!ffmpeg.isLoaded()) {
            await ffmpeg.load();
        }

        statusMsg.innerText = '📂 جاري قراءة الملفات...';
        ffmpeg.FS('writeFile', 'input.mp4', await fetchFile(currentVideoFile));

        const bgAudioFile = document.getElementById('bgAudioInput').files[0];
        if (bgAudioFile) {
            ffmpeg.FS('writeFile', 'bgaudio.mp3', await fetchFile(bgAudioFile));
        }

        const hasText = overlayText.value.trim().length > 0;
        if (hasText) {
            const w = videoPreview.videoWidth || 1280;
            const h = videoPreview.videoHeight || 720;
            const textBlob = await createTextImageBlob(
                overlayText.value.trim(),
                textColor.value,
                textSize.value,
                w, h,
                textPos.value
            );
            ffmpeg.FS('writeFile', 'text.png', await fetchFile(textBlob));
        }

        const start = numStart.value;
        const end = numEnd.value;
        const speed = parseFloat(videoSpeed.value);
        const vol = parseInt(audioVolume.value) / 100;
        const autoSilence = document.getElementById('autoSilence').checked;
        const silenceDb = document.getElementById('silenceDb').value;
        const aspect = document.getElementById('aspectRatio').value;
        const transform = document.getElementById('transformVideo').value;

        let args = ['-ss', `${start}`, '-to', `${end}`, '-i', 'input.mp4'];
        let inputIndex = 1;
        let textInputIdx = -1;
        let audioInputIdx = -1;

        if (hasText) {
            args.push('-i', 'text.png');
            textInputIdx = inputIndex++;
        }
        if (bgAudioFile) {
            args.push('-i', 'bgaudio.mp3');
            audioInputIdx = inputIndex++;
        }

        // بناء فلاتر الفيديو
        let vFilters = [];
        if (speed !== 1.0) vFilters.push(`setpts=${(1 / speed).toFixed(2)}*PTS`);
        
        if (brightness.value != 0 || contrast.value != 1 || saturation.value != 1) {
            vFilters.push(`eq=brightness=${brightness.value}:contrast=${contrast.value}:saturation=${saturation.value}`);
        }

        if (transform === 'hflip') vFilters.push('hflip');
        else if (transform === '90') vFilters.push('transpose=1');
        else if (transform === '180') vFilters.push('transpose=2,transpose=2');

        if (aspect === '9:16') vFilters.push('scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2');
        else if (aspect === '16:9') vFilters.push('scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2');
        else if (aspect === '1:1') vFilters.push('scale=1080:1080:force_original_aspect_ratio=decrease,pad=1080:1080:(ow-iw)/2:(oh-ih)/2');

        // بناء فلاتر الصوت
        let aFilters = [];
        if (autoSilence) {
            aFilters.push(`silenceremove=start_periods=1:start_duration=0.2:start_threshold=${silenceDb}dB:stop_periods=-1:stop_duration=0.3:stop_threshold=${silenceDb}dB`);
        }
        if (speed !== 1.0) aFilters.push(`atempo=${speed}`);
        if (vol !== 1.0) aFilters.push(`volume=${vol}`);

        // دمج الفلاتر المعقدة
        let filterComplex = [];
let lastV = '0:v';
if (vFilters.length > 0) {
filterComplex.push([0:v]${vFilters.join(',')}[v1]);
lastV = 'v1';
}
if (hasText) {
filterComplex.push([${lastV}][${textInputIdx}:v]overlay=0:0[vout]);
lastV = 'vout';
}
let lastA = '0:a';
if (aFilters.length > 0) {
filterComplex.push([0:a]${aFilters.join(',')}[a1]);
lastA = 'a1';
}
if (bgAudioFile) {
filterComplex.push([${lastA}][${audioInputIdx}:a]amix=inputs=2:duration=first[aout]);
lastA = 'aout';
}
if (filterComplex.length > 0) {
args.push('-filter_complex', filterComplex.join(';'));
args.push('-map', lastV.includes(':') ? lastV : [${lastV}]);
args.push('-map', lastA.includes(':') ? lastA : [${lastA}]);
}
args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-c:a', 'aac', 'final_output.mp4');
statusMsg.innerText = '🎬 جاري تصدير الفيديو... لا تغلق الصفحة';
await ffmpeg.run(...args);
const data = ffmpeg.FS('readFile', 'final_output.mp4');
const url = URL.createObjectURL(new Blob([data.buffer], { type: 'video/mp4' }));
const a = document.createElement('a');
a.href = url;
a.download = CasualEdit_${Date.now()}.mp4;
a.click();
statusMsg.innerText = '✅ تم التصدير بنجاح! تم حفظ الفيديو في جهازك.';
} catch (err) {
console.error(err);
statusMsg.innerText = '❌ حدث خطأ أثناء المعالجة: تأكد من أن الفيديو يحتوي على صوت.';
} finally {
btn.disabled = false;
}
});
