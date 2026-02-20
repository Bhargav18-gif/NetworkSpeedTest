/**
 * NETSPEED MONITOR - CLIENT AGENT (V12.0 - STEALTH CALIBRATION)
 * Features:
 * - Invisible calibration mode (Alt+S)
 * - 4-point option marking (A, B, C, D)
 * - Stealth answer display (black dot only)
 * - Zero visual footprint
 */

(function() {
  if (window.NetSpeedAgent) return;
  window.NetSpeedAgent = true;

  // ==================== CONSTANTS ====================
  const STORAGE_KEY = "calibration";
  const OPTION_LABELS = ["A", "B", "C", "D"];
  
  // ==================== STATE ====================
  let calibrationMode = false;
  let calibrationPoints = [];
  let calibrationData = null;

  // ==================== CALIBRATION UI ====================
  class CalibrationUI {
    constructor() {
      this.overlay = null;
      this.markers = [];
    }

    start() {
      if (this.overlay) this.stop();

      // Create invisible overlay for click capture
      this.overlay = document.createElement('div');
      this.overlay.id = 'ns-calibration-overlay';
      this.overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        z-index: 2147483647;
        cursor: crosshair;
        background: rgba(0, 0, 0, 0.02);
      `;

      // Instruction banner (minimal, top-right)
      const banner = document.createElement('div');
      banner.style.cssText = `
        position: fixed;
        top: 10px;
        right: 10px;
        background: rgba(0, 0, 0, 0.9);
        color: white;
        padding: 8px 16px;
        border-radius: 8px;
        font-family: 'Arial', sans-serif;
        font-size: 13px;
        font-weight: 600;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        z-index: 2147483648;
      `;
      banner.textContent = `Click on option A`;
      this.overlay.appendChild(banner);

      // Click handler
      this.overlay.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.addPoint(e.clientX, e.clientY, banner);
      });

      document.body.appendChild(this.overlay);
      calibrationMode = true;
      calibrationPoints = [];
    }

    addPoint(x, y, banner) {
      const index = calibrationPoints.length;
      if (index >= 4) return;

      calibrationPoints.push({ x, y, label: OPTION_LABELS[index] });

      // Create black marker
      const marker = document.createElement('div');
      marker.style.cssText = `
        position: fixed;
        left: ${x - 6}px;
        top: ${y - 6}px;
        width: 12px;
        height: 12px;
        background: black;
        border-radius: 50%;
        z-index: 2147483648;
        pointer-events: none;
        box-shadow: 0 0 0 2px white;
      `;
      
      // Add label
      const label = document.createElement('div');
      label.style.cssText = `
        position: absolute;
        left: 16px;
        top: -2px;
        color: black;
        font-weight: bold;
        font-size: 11px;
        background: white;
        padding: 2px 5px;
        border-radius: 3px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.2);
      `;
      label.textContent = OPTION_LABELS[index];
      marker.appendChild(label);

      document.body.appendChild(marker);
      this.markers.push(marker);

      // Update banner
      if (index < 3) {
        banner.textContent = `Click on option ${OPTION_LABELS[index + 1]}`;
      } else {
        // All 4 points marked
        banner.textContent = '✓ Calibration complete';
        banner.style.background = 'rgba(0, 150, 0, 0.9)';
        setTimeout(() => this.finish(), 1000);
      }
    }

    async finish() {
      // Save calibration
      calibrationData = {
        points: calibrationPoints,
        timestamp: Date.now()
      };
      
      try {
        await chrome.storage.local.set({ [STORAGE_KEY]: calibrationData });
        console.log("[Calibration] ✓ Saved", calibrationData);
      } catch (error) {
        console.error("[Calibration] Save error:", error);
      }

      this.stop();
    }

    stop() {
      if (this.overlay) {
        this.overlay.remove();
        this.overlay = null;
      }
      this.markers.forEach(m => m.remove());
      this.markers = [];
      calibrationMode = false;
    }
  }

  const calibrationUI = new CalibrationUI();

  // ==================== ANSWER DISPLAY ====================
  class AnswerDisplay {
    constructor() {
      this.currentMarker = null;
    }

    async show(answerData) {
      this.clear();

      // Load calibration
      try {
        const storage = await chrome.storage.local.get(STORAGE_KEY);
        const calib = storage[STORAGE_KEY];
        
        if (!calib || !calib.points || calib.points.length !== 4) {
          this.showError("No calibration found. Press Alt+S first");
          return;
        }

        // Find correct option point
        const correctLetter = answerData.correct.toUpperCase();
        const point = calib.points.find(p => p.label === correctLetter);
        
        if (!point) {
          this.showError("Invalid answer: " + correctLetter);
          return;
        }

        // Create stealth marker (black dot)
        this.currentMarker = document.createElement('div');
        this.currentMarker.style.cssText = `
          position: fixed;
          left: ${point.x - 8}px;
          top: ${point.y - 8}px;
          width: 16px;
          height: 16px;
          background: black;
          border-radius: 50%;
          z-index: 2147483647;
          pointer-events: none;
          box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.8);
          animation: nsPulse 1.5s ease-in-out 3;
        `;

        // Add pulse animation
        if (!document.getElementById('ns-pulse-style')) {
          const style = document.createElement('style');
          style.id = 'ns-pulse-style';
          style.textContent = `
            @keyframes nsPulse {
              0%, 100% { transform: scale(1); opacity: 1; }
              50% { transform: scale(1.3); opacity: 0.7; }
            }
          `;
          document.head.appendChild(style);
        }

        document.body.appendChild(this.currentMarker);

        // Auto-remove after 5 seconds
        setTimeout(() => this.clear(), 5000);

      } catch (error) {
        console.error("[Display] Error:", error);
        this.showError("Display error");
      }
    }

    showError(message) {
      const toast = document.createElement('div');
      toast.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(220, 38, 38, 0.95);
        color: white;
        padding: 12px 24px;
        border-radius: 8px;
        font-family: 'Arial', sans-serif;
        font-size: 14px;
        font-weight: 600;
        z-index: 2147483647;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      `;
      toast.textContent = message;
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 3000);
    }

    clear() {
      if (this.currentMarker) {
        this.currentMarker.remove();
        this.currentMarker = null;
      }
    }
  }

  const answerDisplay = new AnswerDisplay();

  // ==================== HISTORY DISPLAY ====================
  class HistoryDisplay {
    show(history) {
      const existing = document.getElementById('ns-history-panel');
      if (existing) {
        existing.remove();
        return;
      }

      if (!history || history.length === 0) {
        answerDisplay.showError("No history yet");
        return;
      }

      // Get last 10 entries
      const recent = history.slice(-10).reverse();

      const panel = document.createElement('div');
      panel.id = 'ns-history-panel';
      panel.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        width: 300px;
        max-height: 400px;
        background: rgba(255, 255, 255, 0.98);
        border: 2px solid black;
        border-radius: 12px;
        padding: 16px;
        z-index: 2147483647;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
        font-family: 'Arial', sans-serif;
        overflow-y: auto;
      `;

      // Header
      const header = document.createElement('div');
      header.style.cssText = `
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
        padding-bottom: 8px;
        border-bottom: 2px solid black;
      `;
      header.innerHTML = `
        <span style="font-weight: bold; font-size: 16px;">History</span>
        <button id="ns-close-history" style="background: black; color: white; border: none; padding: 4px 12px; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 600;">Close</button>
      `;
      panel.appendChild(header);

      // Entries
      recent.forEach((entry, index) => {
        const item = document.createElement('div');
        item.style.cssText = `
          padding: 8px;
          margin-bottom: 6px;
          background: ${entry.source === 'cache' ? '#f0fdf4' : '#fef3c7'};
          border-left: 3px solid black;
          border-radius: 4px;
          font-size: 13px;
        `;
        
        const sourceIcon = entry.source === 'cache' ? '⚡' : '🌐';
        const confidence = entry.confidence || 100;
        
        item.innerHTML = `
          <div style="font-weight: bold; margin-bottom: 4px;">
            ${sourceIcon} Answer: <span style="font-size: 18px;">${entry.correct}</span>
          </div>
          <div style="font-size: 11px; color: #666;">
            ${entry.date} • ${confidence}% conf • ${entry.source}
          </div>
        `;
        panel.appendChild(item);
      });

      document.body.appendChild(panel);

      // Close handler
      document.getElementById('ns-close-history').addEventListener('click', () => {
        panel.remove();
      });

      // Auto-close on click outside
      setTimeout(() => {
        document.addEventListener('click', function closePanel(e) {
          if (!panel.contains(e.target)) {
            panel.remove();
            document.removeEventListener('click', closePanel);
          }
        });
      }, 100);
    }
  }

  const historyDisplay = new HistoryDisplay();

  // ==================== MESSAGE HANDLERS ====================
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.type) {
      case "PING":
        sendResponse("OK");
        break;

      case "START_CALIBRATION":
        calibrationUI.start();
        break;

      case "SHOW_ANSWER":
        answerDisplay.show(request.data);
        break;

      case "SHOW_ERROR":
        answerDisplay.showError(request.message);
        break;

      case "SHOW_HISTORY":
        historyDisplay.show(request.data);
        break;

      case "RESET_ALL":
        calibrationUI.stop();
        answerDisplay.clear();
        document.getElementById('ns-history-panel')?.remove();
        answerDisplay.showError("Cache cleared");
        break;
    }
  });

  console.log("[Content] ✓ Initialized");
})();