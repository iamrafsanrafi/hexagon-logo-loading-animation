// --- Configuration & Constants ---
const CANVAS_WIDTH = 100;
const CANVAS_HEIGHT = 100;
const HEXAGON_STROKE_COLOR = "#00cf5d";
const FILL_RGB = "0, 207, 93"; // RGB values for #00cf5d
const STROKE_WIDTH = 5;

// Hexagon shape coordinates
const HEXAGON_POINTS = [
    { x: 50, y: 4 },
    { x: 10.5, y: 27 },
    { x: 10.5, y: 73 },
    { x: 50, y: 96 },
    { x: 89.5, y: 73 },
    { x: 89.5, y: 27 },
    { x: 50, y: 4 }
];

// --- Animation Timing Constants (in milliseconds) ---
const HEXAGON_DRAW_DURATION = 1800;
const R_FADE_DURATION = 800;
const FAST_SPEED_MULTIPLIER = 0.5;

// --- Segment Timing Calculation ---
let totalPhysicalLength = 0;
const segmentLengths = [];
const speedMultipliers = [
    1.0,
    FAST_SPEED_MULTIPLIER,
    FAST_SPEED_MULTIPLIER,
    FAST_SPEED_MULTIPLIER,
    FAST_SPEED_MULTIPLIER,
    1.0
];
const segmentTimeRatios = [];

// 1. Calculate physical length and time ratio for each segment
for (let i = 0; i < HEXAGON_POINTS.length - 1; i++) {
    const p1 = HEXAGON_POINTS[i];
    const p2 = HEXAGON_POINTS[i + 1];
    const length = Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
    segmentLengths.push(length);
    totalPhysicalLength += length;

    // Time Ratio is proportional to (Physical Length * Speed Multiplier)
    segmentTimeRatios.push(length * speedMultipliers[i]);
}

// 2. Normalize the Time Ratios (Sum must equal 100%)
const totalTimeRatioSum = segmentTimeRatios.reduce((a, b) => a + b, 0);
const normalizedTimeRatios = segmentTimeRatios.map(ratio => ratio / totalTimeRatioSum);

// 3. Create the Time Markers (When each segment ends in the 0 to 1 time range)
let currentTimeMarker = 0;
const segmentTimeMarkers = [0]; // Start at 0
for (const ratio of normalizedTimeRatios) {
    currentTimeMarker += ratio;
    segmentTimeMarkers.push(currentTimeMarker);
}

// --- DOM Elements ---
const canvas = document.getElementById("logo-canvas");
const rLetter = document.getElementById("r-letter");
const ctx = canvas.getContext("2d");

// --- Animation State & Timeline ---
const state = {
    drawProgress: 0,
    rOpacity: 0,
    startTime: null,
    currentPhase: 0,
    totalTimeline: [
        // Phase 0: Stroke Draw
        { duration: HEXAGON_DRAW_DURATION, start: 0 },
        // Phase 1: Fill and R Fade
        { duration: R_FADE_DURATION, start: HEXAGON_DRAW_DURATION }
    ]
};

// --- Helper Functions ---
const easeInOut = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

const getPhaseProgress = (elapsed) => {
    const phase = state.totalTimeline[state.currentPhase];
    if (!phase) return 1;

    const { duration, start } = phase;
    const localTime = elapsed - start;
    if (localTime < 0) return 0;

    return Math.min(1, localTime / duration);
};

// --- Drawing Function (Phase 0) ---
const drawHexagonStroke = (progress) => {
    // 1. Determine which segment we are in based on the time progress (0 to 1)
    let segmentIndex = -1;
    for (let i = 0; i < segmentTimeMarkers.length - 1; i++) {
        if (progress >= segmentTimeMarkers[i] && progress <= segmentTimeMarkers[i + 1]) {
            segmentIndex = i;
            break;
        }
    }

    if (segmentIndex === -1) {
        segmentIndex = normalizedTimeRatios.length - 1;
    }

    let physicalProgress = 0;

    // Add up the physical lengths of all completed, prior segments
    for (let i = 0; i < segmentIndex; i++) {
        physicalProgress += segmentLengths[i];
    }

    // Calculate the progress within the current segment (0 to 1)
    const segmentStartTime = segmentTimeMarkers[segmentIndex];
    const segmentEndTime = segmentTimeMarkers[segmentIndex + 1];
    const segmentDurationRatio = segmentEndTime - segmentStartTime;

    const progressInSegment = (progress - segmentStartTime) / segmentDurationRatio;

    // Add the partial length of the current segment
    physicalProgress += segmentLengths[segmentIndex] * progressInSegment;

    // 3. Draw the segments up to the calculated physical progress
    const targetLength = physicalProgress;
    let currentLength = 0;

    ctx.strokeStyle = HEXAGON_STROKE_COLOR;
    ctx.lineWidth = STROKE_WIDTH;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();

    ctx.moveTo(HEXAGON_POINTS[0].x, HEXAGON_POINTS[0].y);

    for (let i = 0; i < HEXAGON_POINTS.length - 1; i++) {
        const p1 = HEXAGON_POINTS[i];
        const p2 = HEXAGON_POINTS[i + 1];
        const segmentLength = segmentLengths[i];

        if (currentLength + segmentLength <= targetLength) {
            // Draw full segment
            ctx.lineTo(p2.x, p2.y);
            currentLength += segmentLength;
        } else if (currentLength < targetLength) {
            // Draw partial segment
            const remainingLength = targetLength - currentLength;
            const ratio = remainingLength / segmentLength;

            const endX = p1.x + (p2.x - p1.x) * ratio;
            const endY = p1.y + (p2.y - p1.y) * ratio;

            ctx.lineTo(endX, endY);
            break;
        }
    }
    ctx.stroke();
};

// --- Main Animation Loop ---
let animationFrameId = null;

const animate = (timestamp) => {
    if (!state.startTime) {
        state.startTime = timestamp;
    }

    const elapsed = timestamp - state.startTime;

    // Get total duration of the two active phases
    const totalDuration = state.totalTimeline[1].start + state.totalTimeline[1].duration;

    if (elapsed < totalDuration) {
        let progress;

        // --- 1. Update State Based on Phase ---
        switch (state.currentPhase) {
            case 0:
                progress = getPhaseProgress(elapsed);
                state.drawProgress = easeInOut(progress);
                if (progress >= 1) state.currentPhase++;
                break;
            case 1:
                progress = getPhaseProgress(elapsed);
                state.rOpacity = easeInOut(progress);
                if (progress >= 1) state.currentPhase++;
                break;
        }

        // --- 2. Render Updates ---
        ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.save();

        if (state.currentPhase === 0) {
            // Phase 0: ONLY draw the hexagon
            drawHexagonStroke(state.drawProgress);
        } else {
            // Phase 1: Draw the full Hexagon with dynamic fill opacity
            let fillAlpha = state.rOpacity;
            ctx.fillStyle = `rgba(${FILL_RGB}, ${fillAlpha})`;

            ctx.beginPath();
            ctx.moveTo(HEXAGON_POINTS[0].x, HEXAGON_POINTS[0].y);
            for (let i = 1; i < HEXAGON_POINTS.length - 1; i++) {
                ctx.lineTo(HEXAGON_POINTS[i].x, HEXAGON_POINTS[i].y);
            }
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = HEXAGON_STROKE_COLOR;
            ctx.lineWidth = STROKE_WIDTH;
            ctx.lineJoin = "round";
            ctx.lineCap = "round";
            ctx.stroke();
        }

        ctx.restore();

        // Apply DOM styles
        rLetter.style.opacity = state.rOpacity;

        // Loop
        animationFrameId = requestAnimationFrame(animate);
    } else {
        // --- 3. Animation Completes ---
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
        }

        state.rOpacity = 1;
        rLetter.style.opacity = 1;

        // Draw final canvas state
        ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.save();
        ctx.fillStyle = `rgba(${FILL_RGB}, 1)`;
        ctx.beginPath();
        ctx.moveTo(HEXAGON_POINTS[0].x, HEXAGON_POINTS[0].y);

        for (let i = 1; i < HEXAGON_POINTS.length - 1; i++) {
            ctx.lineTo(HEXAGON_POINTS[i].x, HEXAGON_POINTS[i].y);
        }

        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = HEXAGON_STROKE_COLOR;
        ctx.lineWidth = STROKE_WIDTH;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.restore();
    }
};

// Start the animation loop when the window content is fully loaded
window.onload = () => {
    animationFrameId = requestAnimationFrame(animate);
};