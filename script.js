const letterHeight = 76;
const letterPath = "assets/";
const EXPORT_SIZE = 4000;
const SAVE_FOLDER = "Mindustry Logo";

const canvas        = document.getElementById("outputCanvas");
const ctx           = canvas.getContext("2d");
const generateBtn   = document.getElementById("generateBtn");
const downloadBtn   = document.getElementById("downloadBtn");
const tintBtn       = document.getElementById("tintBtn");
const textInput     = document.getElementById("textInput");
const alignSelect   = document.getElementById("alignSelect");
const colorInput    = document.getElementById("colorInput");
const colorInputNum = document.getElementById("colorInputNum");
const colorInputSym = document.getElementById("colorInputSym");
const loadingOverlay = document.getElementById("loadingOverlay");

let useTint = false;

const tintCanvas = document.createElement("canvas");
const tintCtx    = tintCanvas.getContext("2d");
const drawCanvas = document.createElement("canvas");
const drawCtx    = drawCanvas.getContext("2d");

/* ========== مساعدات ========== */
function isNative() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
}

function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result.split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

function canvasToBlob(c) {
    return new Promise((resolve) => c.toBlob(resolve, "image/png"));
}

function setBusy(on) {
    loadingOverlay.classList.toggle("show", on);
    canvas.classList.toggle("saving", on);
}

// صورة مربعة 4000×4000 والنص في النص
function makeExportCanvas(size) {
    const out = document.createElement("canvas");
    out.width = size;
    out.height = size;
    const o = out.getContext("2d");
    o.fillStyle = "#1e1e1e";
    o.fillRect(0, 0, size, size);
    const scale = Math.min((size * 0.9) / canvas.width, (size * 0.9) / canvas.height);
    const w = canvas.width * scale;
    const h = canvas.height * scale;
    o.imageSmoothingEnabled = false;
    o.drawImage(canvas, (size - w) / 2, (size - h) / 2, w, h);
    return out;
}

function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// داخل التطبيق: نحفظ الصورة PNG في فولدر Mindustry Logo
async function saveImage(blob) {
    const fileName = `mindustry_text_${Date.now()}.png`;

    if (isNative()) {
        const { Filesystem } = window.Capacitor.Plugins;
        const data = await blobToBase64(blob);
        const saved = await Filesystem.writeFile({
            path: `${SAVE_FOLDER}/${fileName}`,
            data: data,
            directory: "DOCUMENTS",
            recursive: true
        });
        alert("تم الحفظ في:\n" + saved.uri);
    } else {
        downloadBlob(blob, fileName);
    }
}

/* ========== التوليد ========== */
generateBtn.addEventListener("click", async () => {

    const text = textInput.value;
    if (!text) return;

    const lines    = text.split("\n");
    const allLines = [];
    let maxWidth   = 0;

    for (const line of lines) {

        const symbols = [];

        for (const char of line) {

            const img = await loadLetterImage(char);
            if (!img) continue;

            const ratio     = letterHeight / img.height;
            const drawWidth = Math.max(1, Math.round(img.width * ratio));

            tintCanvas.width  = img.width;
            tintCanvas.height = img.height;
            tintCtx.clearRect(0, 0, img.width, img.height);
            tintCtx.drawImage(img, 0, 0);

            const data = tintCtx.getImageData(0, 0, img.width, img.height).data;

            if (useTint) {
                const code = char.charCodeAt(0);
                let col;

                if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) {
                    col = colorInput.value;
                } else if (code >= 48 && code <= 57) {
                    col = colorInputNum.value;
                } else {
                    col = colorInputSym.value;
                }

                const rC = parseInt(col.slice(1, 3), 16) / 255;
                const gC = parseInt(col.slice(3, 5), 16) / 255;
                const bC = parseInt(col.slice(5, 7), 16) / 255;

                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i], g = data[i + 1], b = data[i + 2];
                    const v = Math.max(r, g, b);
                    data[i]     = v * rC;
                    data[i + 1] = v * gC;
                    data[i + 2] = v * bC;
                }
            }

            symbols.push({
                img: new ImageData(data, img.width, img.height),
                drawWidth
            });
        }

        const width = symbols.reduce((sum, s) => sum + s.drawWidth, 0);
        if (width > maxWidth) maxWidth = width;
        allLines.push(symbols);
    }

    if (maxWidth === 0) return;

    canvas.width  = maxWidth;
    canvas.height = letterHeight * allLines.length;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let y = 0;

    for (const symbols of allLines) {
        const lineWidth = symbols.reduce((sum, s) => sum + s.drawWidth, 0);

        let x = 0;
        const align = alignSelect.value;
        if (align === "center")     x = (canvas.width - lineWidth) / 2;
        else if (align === "right") x = canvas.width - lineWidth;

        for (const s of symbols) {
            drawCanvas.width  = s.img.width;
            drawCanvas.height = s.img.height;
            drawCtx.putImageData(s.img, 0, 0);

            ctx.drawImage(
                drawCanvas,
                0, 0, s.img.width, s.img.height,
                x, y, s.drawWidth, letterHeight
            );
            x += s.drawWidth;
        }
        y += letterHeight;
    }

    downloadBtn.disabled = false;
});

/* ========== حفظ PNG (4000×4000) ========== */
downloadBtn.addEventListener("click", async () => {
    if (!canvas.width) return;

    setBusy(true);
    try {
        // نعطي المتصفح فرصة يرسم الأنيميشن قبل العملية الثقيلة
        await new Promise((r) => setTimeout(r, 50));
        const blob = await canvasToBlob(makeExportCanvas(EXPORT_SIZE));
        if (!blob) throw new Error("فشل إنشاء الصورة");
        await saveImage(blob);
    } catch (err) {
        alert("فشل الحفظ: " + (err.message || err));
    } finally {
        setBusy(false);
    }
});

/* ========== تحميل الحروف ========== */
const imageCache = new Map();

function loadLetterImage(char) {
    const name = getFileName(char);

    if (imageCache.has(name)) return imageCache.get(name);

    const promise = new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);

        img.onerror = () => {
            const fallback = new Image();
            fallback.crossOrigin = "anonymous";
            fallback.onload  = () => resolve(fallback);
            fallback.onerror = () => resolve(null);
            fallback.src = `${letterPath}space.png`;
        };

        img.src = `${letterPath}${name}.png`;
    });

    imageCache.set(name, promise);
    return promise;
}

function getFileName(char) {
    if (char === " ") return "space";
    if (/[a-z]/i.test(char)) return char.toUpperCase();
    if (/[0-9]/.test(char))  return char;

    const specialMap = {
        "!": "excl", "?": "quest", ".": "dot", ",": "comma",
        "(": "circl_bracket_start", ")": "circl_bracket_end",
        "[": "squr_bracket_start", "]": "squr_bracket_end",
        "{": "figure_bracket_start", "}": "figure_bracket_end",
        "/": "slash", "+": "plus", "-": "minus", "=": "equal",
        "'": "single", "<": "bigger", ">": "smaller", ":": "double_dot"
    };
    return specialMap[char] || "space";
}

/* ========== التلوين ========== */
tintBtn.addEventListener("click", () => {
    useTint = !useTint;
    document.getElementById("colorDiv").style.display = useTint ? "flex" : "none";
    generateBtn.click();
});

colorInput.addEventListener("input",    () => { if (useTint) generateBtn.click(); });
colorInputNum.addEventListener("input", () => { if (useTint) generateBtn.click(); });
colorInputSym.addEventListener("input", () => { if (useTint) generateBtn.click(); });
