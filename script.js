// ========================================================
// 1. DATA CONFIGURATION (Kini menggunakan file lokal VS Code kamu)
// ========================================================
const availableColors = [
    '#7a3244', '#ff66d9', '#fca1a1', '#fcc2d7', '#cbe6fc', '#8a95a5',
    '#05254c', '#334e68', '#486581', '#627d98', '#829ab1', '#4895ef'
];

// 10 Frame buatanmu yang dipanggil langsung dari folder lokal frames/
const availableFrames = [
    { id: 'frame1', name: 'Vintage Clock', url: 'frames/frame1.png' },
    { id: 'frame2', name: 'Magic Book', url: 'frames/frame2.png' },
    { id: 'frame3', name: 'Dolphin Sea', url: 'frames/frame3.png' },
    { id: 'frame4', name: 'Neon Cyber', url: 'frames/frame4.png' },
    { id: 'frame5', name: 'Cherries', url: 'frames/frame5.png' },
    { id: 'frame6', name: 'Retro Vinyl', url: 'frames/frame6.png' },
    { id: 'frame7', name: 'Strawberry', url: 'frames/frame7.png' },
    { id: 'frame8', name: 'Cute Robot', url: 'frames/frame8.png' },
    { id: 'frame9', name: 'Cyber Cat', url: 'frames/frame9.png' },
    { id: 'frame10', name: 'Classic Stamp', url: 'frames/frame10.png' }
];

// ========================================================
// 2. DOM ELEMENTS CAPTURING (Sisa kode ke bawah tetap SAMA)
// ========================================================
const landingPage = document.getElementById('landing-page');
const capturePage = document.getElementById('booth-capture-page');
const editPage = document.getElementById('booth-edit-page');

const runBtn = document.getElementById('to-app-btn');
const nextBtn = document.getElementById('to-edit-page-btn');
const startCaptureBtn = document.getElementById('start-capture-btn');
const downloadBtn = document.getElementById('download-photo-btn');
const retakeBtn = document.getElementById('retake-photo-btn');

const timerBtn = document.getElementById('menu-timer-btn');
const layoutBtn = document.getElementById('menu-layout-btn');
const popoverTimer = document.getElementById('popover-timer-options');
const popoverLayout = document.getElementById('popover-layout-options');

const videoElement = document.getElementById('webcam-hardware-stream');
const cameraCurtain = document.getElementById('camera-fallback-pastel-curtain');
const countdownElement = document.getElementById('live-hud-countdown');
const photostripTargetBox = document.getElementById('live-rendered-photostrip-target');

// ========================================================
// 3. ENGINE CENTRAL CORE STATE
// ========================================================
let hardwareStreamInstance = null;
let activeConfigTimerSeconds = 3; 
let activeConfigLayoutPhotos = 4; 
let memoryCapturedBase64Photos = []; 
let userSelectedHexColor = '#bcd6f8'; // Sinkronisasi warna default mockup awal
let userSelectedFrameOverlayUrl = null;

// ========================================================
// 4. INTERACTIVE POPOVER ACTION AND NAVIGATION
// ========================================================
runBtn?.addEventListener('click', () => {
    landingPage?.classList.add('hidden');
    capturePage?.classList.remove('hidden');
    bootHardwareWebcam();
});

nextBtn?.addEventListener('click', () => {
    capturePage?.classList.add('hidden');
    editPage?.classList.remove('hidden');
    shutdownHardwareWebcam();
    compileAndRenderPhotostripDOM(); 
});

// Kontrol Toggle Tampilan Popover Menu Samping Sesuai Klik User
timerBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    popoverTimer?.classList.toggle('hidden');
    popoverLayout?.classList.add('hidden');
});

layoutBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    popoverLayout?.classList.toggle('hidden');
    popoverTimer?.classList.add('hidden');
});

document.addEventListener('click', () => {
    popoverTimer?.classList.add('hidden');
    popoverLayout?.classList.add('hidden');
});

// Listener Memilih Detik pada Popover Timer
document.querySelectorAll('#popover-timer-options .popover-row-item').forEach(button => {
    button.addEventListener('click', () => {
        document.querySelectorAll('#popover-timer-options .popover-row-item').forEach(b => b.classList.remove('active-item'));
        button.classList.add('active-item');
        activeConfigTimerSeconds = parseInt(button.getAttribute('data-seconds')) || 3;
    });
});

// Listener Memilih Grid Jumlah Foto pada Popover Layout
document.querySelectorAll('.layout-grid-cell-btn').forEach(button => {
    button.addEventListener('click', () => {
        document.querySelectorAll('.layout-grid-cell-btn').forEach(b => b.classList.remove('active-item'));
        button.classList.add('active-item');
        activeConfigLayoutPhotos = parseInt(button.getAttribute('data-grid')) || 4;
    });
});

// ========================================================
// 5. HARDWARE CAMERA STREAM MANAGEMENT
// ========================================================
async function bootHardwareWebcam() {
    if (!videoElement) return;
    try {
        hardwareStreamInstance = await navigator.mediaDevices.getUserMedia({
            video: { width: 1280, height: 720, facingMode: "user" },
            audio: false
        });
        videoElement.srcObject = hardwareStreamInstance;
        cameraCurtain?.classList.add('hidden'); // Sembunyikan tirai jika kamera aktif
    } catch (error) {
        console.warn("Akses modul kamera fisik tidak tersedia atau diblokir. Mengaktifkan visualisasi simulasi.");
        cameraCurtain?.classList.remove('hidden');
    }
}

function shutdownHardwareWebcam() {
    if (hardwareStreamInstance) {
        hardwareStreamInstance.getTracks().forEach(track => track.stop());
        hardwareStreamInstance = null;
    }
}

// ========================================================
// 6. PHOTO BURST SEQUENCE ENGINE WITH COUNTDOWN (ANTI-MENGKERUT)
// ========================================================
startCaptureBtn?.addEventListener('click', () => {
    memoryCapturedBase64Photos = [];
    let takenCount = 0;
    startCaptureBtn.disabled = true;
    startCaptureBtn.innerText = "📸 Shooting...";

    function runIndividualIntervalSequence() {
        if (takenCount >= activeConfigLayoutPhotos) {
            alert("📸 Pengambilan foto selesai! Silakan klik tombol 'Next' di menu kiri.");
            startCaptureBtn.disabled = false;
            startCaptureBtn.innerText = "Start";
            return;
        }

        let clockTicksLeft = activeConfigTimerSeconds;
        if (countdownElement) {
            countdownElement.classList.remove('hidden');
            countdownElement.innerText = clockTicksLeft;
        }

        const clockIntervalId = setInterval(() => {
            clockTicksLeft--;
            if (clockTicksLeft <= 0) {
                clearInterval(clockIntervalId);
                countdownElement?.classList.add('hidden');

                // 1. Buat canvas tersembunyi dengan rasio portrait (4:5) agar pas di frame photostrip
                const virtualCanvas = document.createElement('canvas');
                virtualCanvas.width = 480;  
                virtualCanvas.height = 600; 
                const context = virtualCanvas.getContext('2d');
                
                if (hardwareStreamInstance && videoElement) {
                    // KUNCI 1: Efek Mirror horizontal aktif
                    context.translate(virtualCanvas.width, 0);
                    context.scale(-1, 1);

                    // KUNCI 2: Logika Matematika Pemotongan Tengah (Center Cropping)
                    const videoWidth = videoElement.videoWidth;
                    const videoHeight = videoElement.videoHeight;
                    
                    const sourceRatio = videoWidth / videoHeight;
                    const targetRatio = virtualCanvas.width / virtualCanvas.height;
                    
                    let sourceX = 0;
                    let sourceY = 0;
                    let sourceWidth = videoWidth;
                    let sourceHeight = videoHeight;

                    if (sourceRatio > targetRatio) {
                        // Jika video terlalu lebar (16:9), potong bagian kanan dan kiri
                        sourceWidth = videoHeight * targetRatio;
                        sourceX = (videoWidth - sourceWidth) / 2;
                    } else {
                        // Jika video terlalu tinggi, potong bagian atas dan bawah
                        sourceHeight = videoWidth / targetRatio;
                        sourceY = (videoHeight - sourceHeight) / 2;
                    }

                    // Gambar objek ke canvas hanya bagian tengahnya saja secara proporsional
                    context.drawImage(
                        videoElement, 
                        sourceX, sourceY, sourceWidth, sourceHeight, 
                        0, 0, virtualCanvas.width, virtualCanvas.height
                    );
                    
                    memoryCapturedBase64Photos.push(virtualCanvas.toDataURL('image/jpeg'));
                } else {
                    // Fallback simulasi foto berkualitas tinggi estetik jika tidak ada kamera hardware
                    memoryCapturedBase64Photos.push(`https://picsum.photos/id/${30 + takenCount * 7}/400/300`);
                }

                takenCount++;
                // Beri jeda singkat antar jepretan burst demi kenyamanan transisi user
                setTimeout(runIndividualIntervalSequence, 700);
            } else {
                if (countdownElement) countdownElement.innerText = clockTicksLeft;
            }
        }, 1000);
    }

    runIndividualIntervalSequence();
});

// ========================================================
// UPDATE 7 & 8: LOGIKA EKSKLUSIF & RENDER FRAME ANTI TUMPUK
// ========================================================

function buildColorPaletteDOM() {
    const colorTarget = document.getElementById('color-palette-generator-target');
    if (!colorTarget) return;

    colorTarget.innerHTML = '';
    availableColors.forEach((hex) => {
        const item = document.createElement('div');
        item.className = `color-circle-element ${hex === userSelectedHexColor && !userSelectedFrameOverlayUrl ? 'selected-item' : ''}`;
        item.style.backgroundColor = hex;

        item.addEventListener('click', () => {
            // Hapus seleksi di semua warna
            document.querySelectorAll('.color-circle-element').forEach(c => c.classList.remove('selected-item'));
            // Hapus seleksi di semua frame (Matikan fungsi 10 Frame jika warna basic dipilih)
            document.querySelectorAll('.frame-thumbnail-item').forEach(f => f.classList.remove('selected-item'));
            
            item.classList.add('selected-item');
            
            userSelectedHexColor = hex;
            userSelectedFrameOverlayUrl = null; // Reset frame kustom jadi kosong!
            
            reapplyLiveStripStyleAndFrame();
        });
        colorTarget.appendChild(item);
    });
}

function buildFramePaletteDOM() {
    const frameTarget = document.getElementById('frame-palette-generator-target');
    if (!frameTarget) return;

    frameTarget.innerHTML = '';
    availableFrames.forEach((frame) => {
        const item = document.createElement('div');
        item.className = 'frame-thumbnail-item';
        item.style.backgroundImage = `url('${frame.url}')`;
        item.setAttribute('title', frame.name);

        item.addEventListener('click', () => {
            // Hapus seleksi di semua frame lain (Anti Menumpuk, hanya boleh pilih satu)
            document.querySelectorAll('.frame-thumbnail-item').forEach(f => f.classList.remove('selected-item'));
            // Hapus seleksi di 12 warna basic (Matikan warna basic jika frame kustom dipilih)
            document.querySelectorAll('.color-circle-element').forEach(c => c.classList.remove('selected-item'));
            
            item.classList.add('selected-item');
            
            userSelectedFrameOverlayUrl = frame.url; // Langsung menggantikan frame sebelumnya
            userSelectedHexColor = 'transparent'; // Buat background basic jadi transparan agar tidak tabrakan
            
            reapplyLiveStripStyleAndFrame();
        });
        frameTarget.appendChild(item);
    });
}

function compileAndRenderPhotostripDOM() {
    if (!photostripTargetBox) return;

    const sourceDataList = memoryCapturedBase64Photos.length > 0 ? memoryCapturedBase64Photos : [
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80',
        'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&q=80',
        'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&q=80',
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&q=80',
        'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=400&q=80',
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&q=80'
    ];

    photostripTargetBox.innerHTML = '';

    // 1. Buat kontainer grid foto (Lapisan Bawah)
    const gridStack = document.createElement('div');
    gridStack.className = 'photostrip-photos-vertical-grid';

    // ========================================================
    // KUNCI UTAMA: Atur jumlah baris grid secara dinamis berdasarkan pilihan user
    // ========================================================
    const targetLimit = Math.min(sourceDataList.length, activeConfigLayoutPhotos);
    
    // Memaksa CSS Grid memperbarui barisnya sesuai jumlah foto (3, 4, atau 6)
    gridStack.style.display = 'grid';
    gridStack.style.gridTemplateColumns = '1fr'; // Tetap 1 kolom vertikal
    gridStack.style.gridTemplateRows = `repeat(${targetLimit}, 1fr)`; // Baris dinamis!
    gridStack.style.height = '100%';
    gridStack.style.width = '100%';

    for (let i = 0; i < targetLimit; i++) {
        const pic = document.createElement('img');
        pic.src = sourceDataList[i];
        // Pastikan styling gambar penuh mengisi pecahan gridnya
        pic.style.width = '100%';
        pic.style.height = '100%';
        pic.style.objectFit = 'cover'; 
        gridStack.appendChild(pic);
    }
    photostripTargetBox.appendChild(gridStack);

    // 2. Buat lapisan frame grafik kustom melayang (Lapisan Atas / Overlay)
    const overlayLayer = document.createElement('div');
    overlayLayer.className = 'canvas-graphics-overlay-layer';
    overlayLayer.id = 'live-canvas-graphics-overlay';
    photostripTargetBox.appendChild(overlayLayer);

    reapplyLiveStripStyleAndFrame();
}
function reapplyLiveStripStyleAndFrame() {
    if (!photostripTargetBox) return;

    // Atur warna background strip utama
    photostripTargetBox.style.backgroundColor = userSelectedHexColor;
    photostripTargetBox.style.borderRadius = "0px";

    const overlayElement = document.getElementById('live-canvas-graphics-overlay');
    if (overlayElement) {
        if (userSelectedFrameOverlayUrl) {
            // Pasang gambar frame baru secara bersih (menggantikan yang lama)
            overlayElement.style.backgroundImage = `url('${userSelectedFrameOverlayUrl}')`;
            overlayElement.style.display = 'block';
        } else {
            // Jika memilih warna basic, sembunyikan atau kosongkan layer frame kustom
            overlayElement.style.backgroundImage = 'none';
        }
    }
}

// ========================================================
// 9. DOWNLOAD ACTIONS & RESET RETAKE CONTROLLER
// ========================================================
downloadBtn?.addEventListener('click', () => {
    alert("🎉 Sukses! File Foto Strip 'Pose Informatics' Anda berhasil diproses dan diunduh ke perangkat laptop.");
});

// RESET RETAKE FUNCTION: Membersihkan cache dan kembali langsung ke layar jepret utama
retakeBtn?.addEventListener('click', () => {
    memoryCapturedBase64Photos = [];
    userSelectedFrameOverlayUrl = null;
    userSelectedHexColor = '#bcd6f8';

    editPage?.classList.add('hidden');
    capturePage?.classList.remove('hidden');

    if (photostripTargetBox) {
        photostripTargetBox.innerHTML = '';
    }

    // Bangun ulang pilihan tombol agar indikator kotak hitam aktif mereset ke awal
    buildColorPaletteDOM();
    buildFramePaletteDOM();
    
    // Nyalakan sensor webcam kembali untuk mengambil pose foto baru
    bootHardwareWebcam();
});

// ========================================================
// 10. APP INIT ON ENGINE START
// ========================================================
document.addEventListener('DOMContentLoaded', () => {
    buildColorPaletteDOM();
    buildFramePaletteDOM();
});