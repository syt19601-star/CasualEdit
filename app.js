const { createFFmpeg, fetchFile } = FFmpeg;
const ffmpeg = createFFmpeg({ log: true });

const videoInput = document.getElementById('videoInput');
const videoPreview = document.getElementById('videoPreview');
const uploadPrompt = document.getElementById('uploadPrompt');
const toolsPanel = document.getElementById('toolsPanel');
const exportBtn = document.getElementById('exportBtn');
const statusText = document.getElementById('statusText');

let selectedFile = null;

videoInput.addEventListener('change', (e) => {
    selectedFile = e.target.files[0];
    if (!selectedFile) return;

    const url = URL.createObjectURL(selectedFile);
    videoPreview.src = url;
    videoPreview.style.display = 'block';
    uploadPrompt.style.display = 'none';
    toolsPanel.style.display = 'block';

    videoPreview.onloadedmetadata = () => {
        document.getElementById('endTime').value = Math.floor(videoPreview.duration);
    };
});

exportBtn.addEventListener('click', async () => {
    if (!selectedFile) return;

    exportBtn.disabled = true;
    statusText.innerText = '⏳ جاري تحميل محرك المونتاج (قد يستغرق ثوانٍ أول مرة)...';

    if (!ffmpeg.isLoaded()) {
        await ffmpeg.load();
    }

    statusText.innerText = '⚙️ جاري معالجة الفيديو...';
    ffmpeg.FS('writeFile', 'input.mp4', await fetchFile(selectedFile));

    const start = document.getElementById('startTime').value || 0;
    const end = document.getElementById('endTime').value;
    const speed = document.getElementById('speedSelect').value;
    const filter = document.getElementById('filterSelect').value;

    let vfFilters = [];
    if (speed !== "1") {
        vfFilters.push(`setpts=${(1 / speed).toFixed(2)}*PTS`);
    }
    if (filter === "grayscale") {
        vfFilters.push("hue=s=0");
    } else if (filter === "contrast") {
        vfFilters.push("eq=contrast=1.3:brightness=0.05");
    }

    let args = ['-ss', `${start}`, '-to', `${end}`, '-i', 'input.mp4'];
    
    if (vfFilters.length > 0) {
        args.push('-vf', vfFilters.join(','));
    }
    if (speed !== "1") {
        args.push('-filter:a', `atempo=${speed}`);
    }

    args.push('-preset', 'ultrafast', 'output.mp4');

    await ffmpeg.run(...args);

    const data = ffmpeg.FS('readFile', 'output.mp4');
    const url = URL.createObjectURL(new Blob([data.buffer], { type: 'video/mp4' }));

    const a = document.createElement('a');
    a.href = url;
    a.download = 'CasualEdit_Video.mp4';
    a.click();

    statusText.innerText = '✅ تم التصدير والتحميل بنجاح!';
    exportBtn.disabled = false;
});
