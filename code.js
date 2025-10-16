// Vision Helper - Advanced Figma Prototyping Plugin
// This plugin provides automated frame connection and frame creation tools
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
// Show UI with proper sizing
figma.showUI(__html__, { width: 460, height: 560 });
// Keep track of selection changes to update UI stats
figma.on('selectionchange', () => {
    updateSelectionStats();
});
// Message handler for UI interactions
figma.ui.onmessage = (msg) => __awaiter(this, void 0, void 0, function* () {
    switch (msg.type) {
        case 'get-initial-stats':
            updateSelectionStats();
            break;
        case 'tab-changed':
            updateSelectionStats(msg.tab);
            break;
        case 'auto-connect-frames':
            yield autoConnectFrames(msg);
            break;
        case 'clear-connections':
            yield clearAllConnections();
            break;
        case 'convert-to-frames':
            convertToFrames(msg);
            break;
        case 'select-all-convertible':
            selectAllConvertible();
            break;
        case 'bulk-update-animations':
            yield bulkUpdateAnimations(msg.animationType);
            break;
        case 'scan-colors':
            yield scanColors();
            break;
        case 'scan-images':
            yield scanImages();
            break;
        case 'apply-color-changes':
            yield applyColorChanges(msg.changes);
            break;
        case 'apply-image-changes':
            yield applyImageChanges(msg.changes);
            break;
        case 'update-color-stats':
            updateColorStats();
            break;
        case 'update-image-stats':
            updateImageStats();
            break;
        case 'update-spacing-stats':
            updateSpacingStats();
            break;
        case 'apply-spacing':
            yield applySpacingAndTidy(msg.spacing, msg.direction);
            break;
        case 'apply-grid':
            yield arrangeGrid(msg.columns, msg.horizontalSpacing, msg.verticalSpacing);
            break;
        default:
            break;
    }
});
// Update selection statistics for the UI
function updateSelectionStats(activeTab = 'connect') {
    const selection = figma.currentPage.selection;
    if (activeTab === 'connect') {
        const frames = selection.filter(node => node.type === 'FRAME');
        const connectionCount = Math.max(0, frames.length - 1);
        figma.ui.postMessage({
            type: 'update-connect-stats',
            frameCount: frames.length,
            connectionCount: connectionCount
        });
    }
    else if (activeTab === 'frames') {
        const convertibleNodes = selection.filter(node => node.type === 'COMPONENT' ||
            node.type === 'INSTANCE' ||
            node.type === 'GROUP' ||
            node.type === 'RECTANGLE' ||
            node.type === 'ELLIPSE' ||
            node.type === 'POLYGON' ||
            node.type === 'STAR' ||
            node.type === 'VECTOR' ||
            node.type === 'TEXT');
        figma.ui.postMessage({
            type: 'update-frames-stats',
            elementCount: selection.length,
            convertibleCount: convertibleNodes.length
        });
    }
    else if (activeTab === 'spacing') {
        updateSpacingStats();
    }
}
// Auto-connect frames in sequence - SIMPLIFIED VERSION
function autoConnectFrames(options) {
    return __awaiter(this, void 0, void 0, function* () {
        const selection = figma.currentPage.selection;
        const frames = selection.filter(node => node.type === 'FRAME');
        if (frames.length < 2) {
            figma.notify('Please select at least 2 frames to connect');
            return;
        }
        // Sort frames by position (left to right, top to bottom)
        const sortedFrames = [...frames].sort((a, b) => {
            if (Math.abs(a.y - b.y) < 50) { // Same row
                return a.x - b.x;
            }
            return a.y - b.y;
        });
        const framesToConnect = options.reverseOrder ? sortedFrames.reverse() : sortedFrames;
        let connectionsCreated = 0;
        try {
            // Create connections between consecutive frames
            for (let i = 0; i < framesToConnect.length - 1; i++) {
                const sourceFrame = framesToConnect[i];
                const targetFrame = framesToConnect[i + 1];
                // Simple interaction - always ON_CLICK with SMART_ANIMATE
                const interaction = {
                    actions: [{
                            type: 'NODE',
                            destinationId: targetFrame.id,
                            navigation: 'NAVIGATE',
                            transition: {
                                type: 'SMART_ANIMATE',
                                easing: { type: 'EASE_OUT' },
                                duration: 0.3
                            },
                            preserveScrollPosition: false
                        }],
                    trigger: { type: 'ON_CLICK' }
                };
                // Replace all reactions with new one (don't append to existing)
                yield sourceFrame.setReactionsAsync([interaction]);
                connectionsCreated++;
            }
            // Create loop connection if requested
            if (options.createLoop && framesToConnect.length > 2) {
                const lastFrame = framesToConnect[framesToConnect.length - 1];
                const firstFrame = framesToConnect[0];
                const loopInteraction = {
                    actions: [{
                            type: 'NODE',
                            destinationId: firstFrame.id,
                            navigation: 'NAVIGATE',
                            transition: {
                                type: 'SMART_ANIMATE',
                                easing: { type: 'EASE_OUT' },
                                duration: 0.3
                            },
                            preserveScrollPosition: false
                        }],
                    trigger: { type: 'ON_CLICK' }
                };
                // Replace all reactions with loop connection
                yield lastFrame.setReactionsAsync([loopInteraction]);
                connectionsCreated++;
            }
            figma.notify(`✅ Created ${connectionsCreated} connections! Switch to prototype mode to test.`);
            // Show bulk update section in UI
            figma.ui.postMessage({
                type: 'connections-created'
            });
        }
        catch (error) {
            figma.notify(`❌ Error creating connections: ${error}`);
        }
        updateSelectionStats();
    });
}
// Clear all prototype connections from selected frames
function clearAllConnections() {
    return __awaiter(this, void 0, void 0, function* () {
        const selection = figma.currentPage.selection;
        const frames = selection.filter(node => node.type === 'FRAME');
        if (frames.length === 0) {
            figma.notify('Please select frames to clear connections from');
            return;
        }
        let connectionsCleared = 0;
        for (const frame of frames) {
            if (frame.reactions && frame.reactions.length > 0) {
                connectionsCleared += frame.reactions.length;
                yield frame.setReactionsAsync([]);
            }
        }
        figma.notify(`🗑️ Cleared ${connectionsCleared} connections from ${frames.length} frames`);
        // Hide bulk update section in UI
        figma.ui.postMessage({
            type: 'connections-cleared'
        });
        updateSelectionStats();
    });
}
// Convert selected elements to frames
function convertToFrames(options) {
    const selection = figma.currentPage.selection;
    const convertibleNodes = selection.filter(node => node.type !== 'FRAME' &&
        node.type !== 'PAGE' &&
        node.type !== 'SLICE');
    if (convertibleNodes.length === 0) {
        figma.notify('Please select elements to convert to frames');
        return;
    }
    const newFrames = [];
    convertibleNodes.forEach(node => {
        // Create new frame
        const frame = figma.createFrame();
        frame.name = `${node.name} Frame`;
        // Position and size the frame to match the original node
        frame.x = node.x;
        frame.y = node.y;
        frame.resize(node.width, node.height);
        // Preserve constraints if requested
        if (options.preserveConstraints && 'constraints' in node) {
            frame.constraints = node.constraints;
        }
        // Preserve effects if requested
        if (options.preserveEffects && 'effects' in node) {
            try {
                frame.effects = node.effects;
            }
            catch (e) {
                // Some effects might not be transferable
            }
        }
        // Clone the original node into the frame
        const clonedNode = node.clone();
        clonedNode.x = 0;
        clonedNode.y = 0;
        // Auto-resize to fit content if requested
        if (options.autoResize) {
            frame.layoutMode = 'VERTICAL';
            frame.primaryAxisSizingMode = 'AUTO';
            frame.counterAxisSizingMode = 'AUTO';
            frame.paddingTop = 0;
            frame.paddingRight = 0;
            frame.paddingBottom = 0;
            frame.paddingLeft = 0;
        }
        frame.appendChild(clonedNode);
        // Insert frame in the same parent at the same index
        const parent = node.parent;
        if (parent && 'insertChild' in parent) {
            const nodeIndex = parent.children.indexOf(node);
            parent.insertChild(nodeIndex, frame);
        }
        // Remove original node
        node.remove();
        newFrames.push(frame);
    });
    // Select the new frames
    figma.currentPage.selection = newFrames;
    figma.notify(`✅ Converted ${convertibleNodes.length} elements to frames`);
    updateSelectionStats('frames');
}
// Select all convertible elements on the current page
function selectAllConvertible() {
    const allNodes = figma.currentPage.findAll();
    const convertibleNodes = allNodes.filter(node => node.type === 'COMPONENT' ||
        node.type === 'INSTANCE' ||
        node.type === 'GROUP' ||
        node.type === 'RECTANGLE' ||
        node.type === 'ELLIPSE' ||
        node.type === 'POLYGON' ||
        node.type === 'STAR' ||
        node.type === 'VECTOR' ||
        node.type === 'TEXT');
    figma.currentPage.selection = convertibleNodes;
    figma.notify(`📋 Selected ${convertibleNodes.length} convertible elements`);
    updateSelectionStats('frames');
}
// Bulk update animations for all existing connections
function bulkUpdateAnimations(animationType) {
    return __awaiter(this, void 0, void 0, function* () {
        const selection = figma.currentPage.selection;
        const frames = selection.filter(node => node.type === 'FRAME');
        if (frames.length === 0) {
            figma.notify('Please select frames with existing connections to update');
            return;
        }
        const transition = getTransitionType(animationType);
        let updatedConnections = 0;
        try {
            for (const frame of frames) {
                if (frame.reactions && frame.reactions.length > 0) {
                    // Update each reaction with new transition
                    const updatedReactions = frame.reactions.map(reaction => (Object.assign(Object.assign({}, reaction), { actions: reaction.actions.map(action => (Object.assign(Object.assign({}, action), { transition: transition }))) })));
                    yield frame.setReactionsAsync(updatedReactions);
                    updatedConnections += updatedReactions.length;
                }
            }
            if (updatedConnections > 0) {
                figma.notify(`🎨 Updated ${updatedConnections} connections with ${animationType} animation!`);
            }
            else {
                figma.notify('No connections found to update. Create connections first!');
            }
        }
        catch (error) {
            figma.notify(`❌ Error updating animations: ${error}`);
        }
    });
}
// Helper function to convert animation types to Figma transitions
function getTransitionType(animationType) {
    switch (animationType) {
        case 'instant':
            return {
                type: 'INSTANT',
                duration: 0
            };
        case 'dissolve':
            return {
                type: 'DISSOLVE',
                easing: { type: 'EASE_OUT' },
                duration: 0.3
            };
        case 'smart-animate':
        default:
            return {
                type: 'SMART_ANIMATE',
                easing: { type: 'EASE_OUT' },
                duration: 0.3
            };
    }
}
// Update color stats for UI
function updateColorStats() {
    const selection = figma.currentPage.selection;
    const frames = selection.filter(node => node.type === 'FRAME');
    figma.ui.postMessage({
        type: 'update-color-stats',
        frameCount: frames.length
    });
}
// Update image stats for UI
function updateImageStats() {
    const selection = figma.currentPage.selection;
    const frames = selection.filter(node => node.type === 'FRAME');
    figma.ui.postMessage({
        type: 'update-image-stats',
        frameCount: frames.length
    });
}
// Update spacing stats for UI
function updateSpacingStats() {
    const selection = figma.currentPage.selection;
    const frames = selection.filter(node => node.type === 'FRAME');
    figma.ui.postMessage({
        type: 'update-spacing-stats',
        frameCount: frames.length
    });
}
// Apply spacing and tidy operation
function applySpacingAndTidy(spacing, direction) {
    return __awaiter(this, void 0, void 0, function* () {
        const selection = figma.currentPage.selection;
        const frames = selection.filter(node => node.type === 'FRAME');
        if (frames.length < 2) {
            figma.notify('Select at least 2 frames to space and tidy');
            return;
        }
        // Determine direction if auto
        let resolvedDirection = 'horizontal';
        if (direction === 'auto') {
            // Compare spread in x vs y
            const xs = frames.map(f => f.x);
            const ys = frames.map(f => f.y);
            const spreadX = Math.max(...xs) - Math.min(...xs);
            const spreadY = Math.max(...ys) - Math.min(...ys);
            resolvedDirection = spreadX >= spreadY ? 'horizontal' : 'vertical';
        }
        else {
            resolvedDirection = direction;
        }
        // Sort frames by position along the axis and compute sizes
        const sorted = [...frames].sort((a, b) => resolvedDirection === 'horizontal' ? a.x - b.x : a.y - b.y);
        // Tidy alignment: align along the cross axis to the average center
        if (resolvedDirection === 'horizontal') {
            const avgCenterY = sorted.reduce((sum, f) => sum + (f.y + f.height / 2), 0) / sorted.length;
            for (const f of sorted) {
                f.y = Math.round(avgCenterY - f.height / 2);
            }
        }
        else {
            const avgCenterX = sorted.reduce((sum, f) => sum + (f.x + f.width / 2), 0) / sorted.length;
            for (const f of sorted) {
                f.x = Math.round(avgCenterX - f.width / 2);
            }
        }
        // Distribute with fixed spacing between bounds of each frame
        if (resolvedDirection === 'horizontal') {
            // Start at min x of the first frame
            let currentX = Math.round(sorted[0].x);
            for (let i = 0; i < sorted.length; i++) {
                const f = sorted[i];
                // Set x for current frame
                f.x = currentX;
                // Move cursor by frame width + spacing
                currentX = Math.round(f.x + f.width + spacing);
            }
        }
        else {
            let currentY = Math.round(sorted[0].y);
            for (let i = 0; i < sorted.length; i++) {
                const f = sorted[i];
                f.y = currentY;
                currentY = Math.round(f.y + f.height + spacing);
            }
        }
        figma.notify(`✅ Applied ${resolvedDirection} spacing (${spacing}px) and tidied ${sorted.length} frames`);
        updateSpacingStats();
    });
}
// Arrange selected frames in a grid (rows of N columns)
function arrangeGrid(columns, horizontalSpacing, verticalSpacing) {
    return __awaiter(this, void 0, void 0, function* () {
        const selection = figma.currentPage.selection;
        const frames = selection.filter(node => node.type === 'FRAME');
        if (frames.length === 0) {
            figma.notify('Select frames to arrange');
            return;
        }
        const cols = Math.max(1, Math.floor(columns));
        const h = Math.max(0, Math.floor(horizontalSpacing));
        const v = Math.max(0, Math.floor(verticalSpacing));
        // Sort by current position (top-left to bottom-right)
        const sorted = [...frames].sort((a, b) => (Math.abs(a.y - b.y) < 50 ? a.x - b.x : a.y - b.y));
        // Determine top-left starting anchor (min x and min y among selection)
        const minX = Math.min(...sorted.map(f => f.x));
        const minY = Math.min(...sorted.map(f => f.y));
        // Compute per-cell sizes based on each frame's own size; we place frames sequentially
        let rowIndex = 0;
        let colIndex = 0;
        let currentY = Math.round(minY);
        while (sorted.length > 0) {
            const rowItems = sorted.splice(0, cols);
            // Determine y for this row and place items left-to-right
            let currentX = Math.round(minX);
            let maxRowHeight = 0;
            for (const f of rowItems) {
                f.x = currentX;
                f.y = currentY;
                currentX = Math.round(f.x + f.width + h);
                if (f.height > maxRowHeight)
                    maxRowHeight = f.height;
            }
            currentY = Math.round(currentY + maxRowHeight + v);
            rowIndex++;
        }
        figma.notify(`✅ Arranged ${frames.length} frames in rows of ${cols}`);
        updateSpacingStats();
    });
}
// Scan for colors across selected frames
function scanColors() {
    return __awaiter(this, void 0, void 0, function* () {
        const selection = figma.currentPage.selection;
        const frames = selection.filter(node => node.type === 'FRAME');
        if (frames.length === 0) {
            figma.notify('Please select frames to scan for colors');
            return;
        }
        const colorMap = new Map();
        // Helper function to extract color from paint
        function extractColorFromPaint(paint) {
            if (paint.type === 'SOLID' && paint.color) {
                const colorKey = `${paint.color.r}_${paint.color.g}_${paint.color.b}`;
                const existing = colorMap.get(colorKey);
                if (existing) {
                    existing.count++;
                }
                else {
                    colorMap.set(colorKey, {
                        color: paint.color,
                        count: 1
                    });
                }
            }
        }
        // Helper function to scan node and its children
        function scanNodeForColors(node) {
            // Check fills
            if (node.fills && Array.isArray(node.fills)) {
                node.fills.forEach(extractColorFromPaint);
            }
            // Check strokes
            if (node.strokes && Array.isArray(node.strokes)) {
                node.strokes.forEach(extractColorFromPaint);
            }
            // Check children recursively
            if (node.children) {
                node.children.forEach(scanNodeForColors);
            }
        }
        // Scan all frames
        frames.forEach(frame => {
            scanNodeForColors(frame);
        });
        const colors = Array.from(colorMap.values());
        figma.ui.postMessage({
            type: 'color-scan-results',
            colors: colors,
            frameCount: frames.length
        });
        figma.notify(`🎨 Found ${colors.length} unique colors across ${frames.length} frames`);
    });
}
// Scan for images across selected frames
function scanImages() {
    return __awaiter(this, void 0, void 0, function* () {
        const selection = figma.currentPage.selection;
        const frames = selection.filter(node => node.type === 'FRAME');
        if (frames.length === 0) {
            figma.notify('Please select frames to scan for images');
            return;
        }
        figma.notify(`🔍 Scanning ${frames.length} frames for images...`);
        const imageMap = new Map();
        let totalImageFills = 0;
        // Helper function to process image paint
        function processImagePaint(paint) {
            return __awaiter(this, void 0, void 0, function* () {
                if (paint.type === 'IMAGE' && paint.imageHash) {
                    totalImageFills++;
                    const existing = imageMap.get(paint.imageHash);
                    if (existing) {
                        existing.count++;
                    }
                    else {
                        try {
                            const image = figma.getImageByHash(paint.imageHash);
                            if (image) {
                                let thumbnail = '';
                                try {
                                    // Create a small temporary rectangle to generate a thumbnail
                                    const tempRect = figma.createRectangle();
                                    tempRect.resize(64, 64); // Small size for thumbnail
                                    tempRect.fills = [{ type: 'IMAGE', imageHash: paint.imageHash, scaleMode: 'FILL' }];
                                    // Export as small PNG thumbnail
                                    const thumbnailBytes = yield tempRect.exportAsync({
                                        format: 'PNG',
                                        constraint: { type: 'WIDTH', value: 32 } // Very small thumbnail
                                    });
                                    thumbnail = figma.base64Encode(thumbnailBytes);
                                    // Clean up temporary rectangle
                                    tempRect.remove();
                                }
                                catch (exportError) {
                                    // Fallback to original image bytes if export fails
                                    try {
                                        const bytes = yield image.getBytesAsync();
                                        // Only use first part of image if it's too large
                                        if (bytes.length > 100000) { // If larger than 100KB
                                            thumbnail = ''; // Skip thumbnail for very large images
                                        }
                                        else {
                                            thumbnail = figma.base64Encode(bytes);
                                        }
                                    }
                                    catch (bytesError) {
                                        thumbnail = '';
                                    }
                                }
                                imageMap.set(paint.imageHash, {
                                    hash: paint.imageHash,
                                    name: `Image ${imageMap.size + 1}`,
                                    count: 1,
                                    thumbnail: thumbnail
                                });
                            }
                        }
                        catch (e) {
                            // Image might be missing or invalid, but continue scanning
                        }
                    }
                }
            });
        }
        // Helper function to scan node and its children
        function scanNodeForImages(node) {
            return __awaiter(this, void 0, void 0, function* () {
                try {
                    // Check fills
                    if (node.fills && Array.isArray(node.fills)) {
                        for (const fill of node.fills) {
                            yield processImagePaint(fill);
                        }
                    }
                    // Check strokes too (images can be in strokes)
                    if (node.strokes && Array.isArray(node.strokes)) {
                        for (const stroke of node.strokes) {
                            yield processImagePaint(stroke);
                        }
                    }
                    // Check children recursively
                    if (node.children && Array.isArray(node.children)) {
                        for (const child of node.children) {
                            yield scanNodeForImages(child);
                        }
                    }
                }
                catch (e) {
                    // Skip problematic nodes and continue
                }
            });
        }
        // Scan all frames
        for (const frame of frames) {
            yield scanNodeForImages(frame);
        }
        const images = Array.from(imageMap.values());
        figma.ui.postMessage({
            type: 'image-scan-results',
            images: images,
            frameCount: frames.length
        });
        if (images.length > 0) {
            figma.notify(`🖼️ Found ${images.length} unique images (${totalImageFills} total uses) across ${frames.length} frames`);
        }
        else {
            figma.notify(`⚠️ No images found in selected frames. Make sure your frames contain image fills.`);
        }
    });
}
// Apply color changes across selected frames
function applyColorChanges(changes) {
    return __awaiter(this, void 0, void 0, function* () {
        const selection = figma.currentPage.selection;
        const frames = selection.filter(node => node.type === 'FRAME');
        if (frames.length === 0) {
            figma.notify('Please select frames to apply color changes');
            return;
        }
        let changesApplied = 0;
        // Helper function to convert hex to RGB
        function hexToRgb(hex) {
            const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
            if (result) {
                return {
                    r: parseInt(result[1], 16) / 255,
                    g: parseInt(result[2], 16) / 255,
                    b: parseInt(result[3], 16) / 255
                };
            }
            return null;
        }
        // Helper function to check if colors match
        function colorsMatch(color1, color2) {
            if (!color1 || !color2)
                return false;
            const tolerance = 0.01;
            return Math.abs(color1.r - color2.r) < tolerance &&
                Math.abs(color1.g - color2.g) < tolerance &&
                Math.abs(color1.b - color2.b) < tolerance;
        }
        // Helper function to update paint array
        function updatePaintArray(paintArray) {
            return paintArray.map(paint => {
                if (paint.type === 'SOLID' && paint.color) {
                    for (const change of changes) {
                        const fromColor = hexToRgb(change.from);
                        if (fromColor && colorsMatch(paint.color, fromColor)) {
                            const toColor = hexToRgb(change.to);
                            if (toColor) {
                                changesApplied++;
                                return Object.assign(Object.assign({}, paint), { color: toColor });
                            }
                        }
                    }
                }
                return paint;
            });
        }
        // Helper function to update node colors recursively
        function updateNodeColors(node) {
            // Update fills
            if (node.fills && Array.isArray(node.fills)) {
                node.fills = updatePaintArray(node.fills);
            }
            // Update strokes
            if (node.strokes && Array.isArray(node.strokes)) {
                node.strokes = updatePaintArray(node.strokes);
            }
            // Update children recursively
            if (node.children) {
                node.children.forEach(updateNodeColors);
            }
        }
        // Apply changes to all frames
        frames.forEach(frame => {
            updateNodeColors(frame);
        });
        figma.notify(`🎨 Applied ${changesApplied} color changes across ${frames.length} frames`);
    });
}
// Apply image changes across selected frames
function applyImageChanges(changes) {
    return __awaiter(this, void 0, void 0, function* () {
        const selection = figma.currentPage.selection;
        const frames = selection.filter(node => node.type === 'FRAME');
        if (frames.length === 0) {
            figma.notify('Please select frames to apply image changes');
            return;
        }
        if (changes.length === 0) {
            figma.notify('No image changes provided');
            return;
        }
        figma.notify(`🔄 Processing ${changes.length} image replacement(s)...`);
        let changesApplied = 0;
        let imagesCreated = 0;
        // Create new images from the uploaded data
        const imageReplacements = new Map();
        for (const change of changes) {
            try {
                if (!change.newImageData || change.newImageData.byteLength === 0) {
                    figma.notify(`❌ Invalid image data for hash ${change.hash}`);
                    continue;
                }
                const newImage = figma.createImage(new Uint8Array(change.newImageData));
                imageReplacements.set(change.hash, newImage.hash);
                imagesCreated++;
            }
            catch (e) {
                figma.notify(`❌ Failed to create image: ${e.message || e}`);
                return;
            }
        }
        if (imagesCreated === 0) {
            figma.notify('❌ No valid images could be created');
            return;
        }
        figma.notify(`✅ Created ${imagesCreated} new images, applying changes...`);
        // Helper function to update paint array
        function updateImagePaintArray(paintArray) {
            if (!Array.isArray(paintArray))
                return paintArray;
            return paintArray.map(paint => {
                if (paint.type === 'IMAGE' && paint.imageHash) {
                    const newImageHash = imageReplacements.get(paint.imageHash);
                    if (newImageHash) {
                        changesApplied++;
                        return Object.assign(Object.assign({}, paint), { imageHash: newImageHash });
                    }
                }
                return paint;
            });
        }
        // Helper function to update node images recursively
        function updateNodeImages(node) {
            try {
                // Update fills
                if (node.fills && Array.isArray(node.fills)) {
                    const originalFills = [...node.fills];
                    node.fills = updateImagePaintArray(node.fills);
                }
                // Update children recursively
                if (node.children && Array.isArray(node.children)) {
                    node.children.forEach(updateNodeImages);
                }
            }
            catch (e) {
                // Skip nodes that can't be updated
            }
        }
        // Apply changes to all frames
        frames.forEach(frame => {
            updateNodeImages(frame);
        });
        if (changesApplied > 0) {
            figma.notify(`🖼️ Successfully replaced ${changesApplied} images across ${frames.length} frames! Use refresh button to update previews.`);
        }
        else {
            figma.notify(`⚠️ No matching images found to replace. Make sure you scanned from the same selection.`);
        }
    });
}
