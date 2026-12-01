const letterHeight = 76;
const letterPath = "assets/";
const canvas = document.getElementById("outputCanvas");
const ctx = canvas.getContext("2d");
const generateBtn = document.getElementById("generateBtn");
const shareBtn = document.getElementById("shareBtn");
const downloadBtn = document.getElementById("downloadBtn");
const tintBtn = document.getElementById("tintBtn");
const textInput = document.getElementById("textInput");
const alignSelect = document.getElementById("alignSelect");
const colorInput = document.getElementById("colorInput"),
      colorInputNum = document.getElementById("colorInputNum"),
      colorInputSym = document.getElementById("colorInputSym");

let useTint = false;
let globalSymbolsData = null; // الاحتفاظ ببيانات الرموز لتوليدها بدقة عالية عند التحميل

generateBtn.addEventListener("click", async () => {
    const text = textInput.value;
    if (!text) return;

    const lines = text.split("\n");
    const allLines = [];
    let maxWidth = 0;

    for (const line of lines) {
        const symbols = [];

        for (const char of line) {
            const img = await loadLetterImage(char);

            const tempCtxCanvas = document.createElement("canvas");
            tempCtxCanvas.width = img.width;
            tempCtxCanvas.height = img.height;
            const tempCtx = tempCtxCanvas.getContext("2d");
            tempCtx.drawImage(img, 0, 0);

            let data, width = img.width, height = img.height;

            try {
                let imageData = tempCtx.getImageData(0, 0, width, height);
                data = imageData.data;

                const code = char.charCodeAt(0);
                let col = "#000000";

                if (useTint) {
                    if (code >= 65 && code <= 122) {
                        col = colorInput.value;
                    } else if (code >= 47 && code <= 57) {
                        col = colorInputNum.value;
                    } else {
                        col = colorInputSym.value;
                    }

                    for (let i = 0; i < data.length; i += 4) {
                        const r = data[i], g = data[i + 1], b = data[i + 2];
                        const rgb = Math.max(r, Math.max(g, b));

                        data[i] = parseInt(col.slice(1, 3), 16) / 255 * rgb;
                        data[i + 1] = parseInt(col.slice(3, 5), 16) / 255 * rgb;
                        data[i + 2] = parseInt(col.slice(5, 7), 16) / 255 * rgb;
                    }
                }
            } catch (e) {
                console.warn("Tint restricted in local file mode:", e);
            }

            const newimg = data ? new ImageData(data, width, height) : img;
            symbols.push({ imgData: newimg, width: width, height: height });
        }

        const lineWidthTotal = symbols.reduce((sum, item) => sum + item.width, 0);
        if (lineWidthTotal > maxWidth) maxWidth = lineWidthTotal;

        allLines.push(symbols);
    }

    globalSymbolsData = { allLines, maxWidth };

    // الرسم العرضي على الشاشة (مع الحفاظ على الأداء)
    renderCanvasTo(canvas, ctx, 1);

    shareBtn.disabled = false;
    downloadBtn.disabled = false;
    document.getElementById("shareFallbackArea").innerHTML = "";
});

function renderCanvasTo(targetCanvas, targetCtx, scale) {
    if (!globalSymbolsData) return;
    const { allLines, maxWidth } = globalSymbolsData;
    const scaledLetterHeight = letterHeight * scale;

    targetCanvas.width = maxWidth * scale;
    targetCanvas.height = scaledLetterHeight * allLines.length;

    targetCtx.imageSmoothingEnabled = false; // الحفاظ على حِدّة البكسل
    targetCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

    let y = 0;

    for (const symbols of allLines) {
        const lineWidth = symbols.reduce((sum, item) => {
            const ratio = scaledLetterHeight / item.height;
            return sum + item.width * ratio;
        }, 0);

        let x = 0;
        const align = alignSelect.value;

        if (align === "center") {
            x = (targetCanvas.width - lineWidth) / 2;
        } else if (align === "right") {
            x = targetCanvas.width - lineWidth;
        }

        for (const item of symbols) {
            const ratio = scaledLetterHeight / item.height;
            const drawWidth = item.width * ratio;

            const tempCanvas = document.createElement("canvas");
            tempCanvas.width = item.width;
            tempCanvas.height = item.height;
            const tCtx = tempCanvas.getContext("2d");
            tCtx.imageSmoothingEnabled = false;

            if (item.imgData instanceof ImageData) {
                tCtx.putImageData(item.imgData, 0, 0);
            } else {
                tCtx.drawImage(item.imgData, 0, 0);
            }

            targetCtx.drawImage(tempCanvas, 0, 0, item.width, item.height, x, y, drawWidth, scaledLetterHeight);
            x += drawWidth;
        }

        y += scaledLetterHeight;
    }
}

// زر التحميل بجودة عالية جداً (4K Quality Ultra Sharp)
downloadBtn.addEventListener("click", () => {
    if (!globalSymbolsData) return;

    const highResCanvas = document.createElement("canvas");
    const highResCtx = highResCanvas.getContext("2d");
    
    // عامل تكبير كبير (Scale x6) لضمان دقة وضوح خيالية تناسب شاشات 4K وبرامج التصميم
    const exportScale = 6; 
    renderCanvasTo(highResCanvas, highResCtx, exportScale);

    highResCanvas.toBlob((blob) => {
        if (!blob) {
            alert("فشل إنشاء الصورة!");
            return;
        }

        const url = URL.createObjectURL(blob);
        const fallbackArea = document.getElementById("shareFallbackArea");
        fallbackArea.innerHTML = "";

        fallbackArea.innerHTML = `
            <div style="background: #1e1e1e; padding: 15px; border: 2px solid #27ae60; border-radius: 8px; display: inline-block;">
                <p style="margin: 0 0 10px 0; color: #fff; font-size: 0.9em;">✨ تم توليد صورة بجودة 4K الخارقة! اضغط على الزر لفتحها، ثم اضغط عليها مطولاً واختر <b>حفظ الصورة</b>:</p>
                <a href="${url}" target="_blank" style="
                    background-color: #27ae60;
                    color: white;
                    padding: 10px 20px;
                    text-decoration: none;
                    border-radius: 5px;
                    font-weight: bold;
                    display: inline-block;
                ">💾 فتح صورة 4K للحفظ</a>
            </div>
        `;
    }, "image/png");
});

// زر المشاركة
shareBtn.addEventListener("click", () => {
    if (!globalSymbolsData) return;

    const shareCanvas = document.createElement("canvas");
    const shareCtx = shareCanvas.getContext("2d");
    renderCanvasTo(shareCanvas, shareCtx, 4); // جودة عالية أيضاً للمشاركة

    shareCanvas.toBlob(async (blob) => {
        if (!blob) {
            alert("فشل إنشاء الصورة!");
            return;
        }

        const file = new File([blob], "mindustry_text_4k.png", { type: "image/png" });
        const fallbackArea = document.getElementById("shareFallbackArea");
        fallbackArea.innerHTML = "";

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({
                    files: [file],
                    title: 'Mindustry Text 4K',
                    text: 'صورة بجودة عالية من مولد نصوص مينداستري'
                });
                return;
            } catch (error) {
                console.log('تم إلغاء المشاركة أو حدث خطأ:', error);
            }
        }

        const blobUrl = URL.createObjectURL(blob);
        fallbackArea.innerHTML = `
            <div style="background: #1e1e1e; padding: 15px; border: 2px solid #2e7dd6; border-radius: 8px; display: inline-block;">
                <p style="margin: 0 0 10px 0; color: #fff; font-size: 0.9em;">اضغط الزر لفتح الصورة، ثم اضغط عليها مطولاً لحفظها أو مشاركتها:</p>
                <a href="${blobUrl}" target="_blank" style="
                    background-color: #2e7dd6;
                    color: white;
                    padding: 10px 20px;
                    text-decoration: none;
                    border-radius: 5px;
                    font-weight: bold;
                    display: inline-block;
                ">📤 افتح الصورة للمشاركة</a>
            </div>
        `;
    }, "image/png");
});

function loadLetterImage(char) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        
        const name = getFileName(char);
        img.src = `${letterPath}${name}.png`;

        img.onerror = () => {
            const fallback = new Image();
            fallback.src = `${letterPath}space.png`;
            fallback.onload = () => resolve(fallback);
        };
    });
}

function getFileName(char) {
    if (char === " ") return "space";
    if (/[a-z]/.test(char)) return char.toUpperCase();
    if (/[A-Z]/.test(char)) return char;
    if (/[0-9]/.test(char)) return char;

    const specialMap = {
        "!": "excl",
        "?": "quest",
        ".": "dot",
        ",": "comma",
        "(": "circl_bracket_start",
        ")": "circl_bracket_end",
        "[": "squr_bracket_start",
        "]": "squr_bracket_end",
        "{": "figure_bracket_start",
        "}": "figure_bracket_end",
        "/": "slash",
        "+": "plus",
        "-": "minus",
        "=": "equal",
        "'": "single",
        "<": "bigger",
        ">": "smaller",
        ":": "double_dot"
    };

    return specialMap[char] || "space";
}

tintBtn.addEventListener("click", () => {
    useTint = !useTint;
    document.getElementById("colorDiv").style.display = useTint ? "flex" : "none";
    generateBtn.click();
});

colorInput.addEventListener("change", () => generateBtn.click());
colorInputNum.addEventListener("change", () => generateBtn.click());
colorInputSym.addEventListener("change", () => generateBtn.click());
