/* ==========================================================================
   UNIFind AI - Interactive Application Logic (Vanilla JavaScript ES6+)
   Autonomous Campus Lost & Found Ecosystem - LPU Design Thinking Capstone
   ========================================================================== */

// --- Default Seed Data for LPU Campus ---
const INITIAL_ITEMS = [
  {
    id: "SD-8921",
    title: "LPU Student Identity Card",
    category: "ID & Documents",
    status: "vault", // 'lost', 'vault', 'claimed'
    location: "Central Library Ground Floor",
    zone: "Central Library",
    timestamp: "Today, 11:20 AM",
    description: "Official LPU ID Card found on Desk 14 in Central Library reading hall.",
    icon: "fa-id-card",
    lockerNo: "Locker #04 (Pod 01)",
    regNo: "12408921",
    hiddenVerification: "Registration No. ends with 8921 and department is CSE",
    reportedBy: "Autonomous Scan (Central Library Pod)"
  },
  {
    id: "SD-4410",
    title: "Casio fx-991CW Calculator",
    category: "Stationery",
    status: "lost",
    location: "Block 34 (CSE/IT)",
    zone: "Block 34 (CSE/IT)",
    timestamp: "Today, 09:45 AM",
    description: "Left behind in Block 34 Room 302 after Calculus tutorial. Has a small carbon-fiber vinyl sticker on back.",
    icon: "fa-calculator",
    lockerNo: null,
    hiddenVerification: "Carbon-fiber sticker with initials 'AS'",
    reportedBy: "Aryan Sharma (Reg: 12405623)"
  },
  {
    id: "SD-3309",
    title: "Apple AirPods Pro (2nd Gen)",
    category: "Electronics",
    status: "vault",
    location: "Uni-Mall Food Court",
    zone: "Uni-Mall",
    timestamp: "Yesterday, 04:15 PM",
    description: "Found on table near Subway in Uni-Mall. Secured inside UNIFind Pod 03.",
    icon: "fa-headphones",
    lockerNo: "Locker #08 (Pod 03)",
    hiddenVerification: "Custom engraving: 'NEVER SETTLE' on front lid",
    reportedBy: "Autonomous Scan (Uni-Mall Pod)"
  },
  {
    id: "SD-1194",
    title: "Milton Thermosteel Flask (750ml)",
    category: "Personal Belongings",
    status: "vault",
    location: "Block 34 (CSE/IT)",
    zone: "Block 34 (CSE/IT)",
    timestamp: "Yesterday, 02:00 PM",
    description: "Deep matte blue bottle found on 2nd floor staircase bench.",
    icon: "fa-bottle-water",
    lockerNo: "Locker #02 (Pod 02)",
    hiddenVerification: "Yellow Batman bat-signal sticker near the base",
    reportedBy: "Autonomous Scan (Block 34 Pod)"
  },
  {
    id: "SD-7712",
    title: "Hostel Room Key with Tag",
    category: "Personal Belongings",
    status: "claimed",
    location: "Boys Hostel 4 / Girls Hostel 1",
    zone: "Boys Hostel 4 / Girls Hostel 1",
    timestamp: "2 Days ago",
    description: "Key with red acrylic tag found near BH4 mess entrance. Successfully claimed via UNIFind QR.",
    icon: "fa-key",
    lockerNo: "Locker #01 (Pod 05)",
    hiddenVerification: "Room 512 printed on reverse of tag",
    reportedBy: "Autonomous Scan (Hostel Hub)"
  }
];

// --- State Management ---
class StateManager {
  constructor() {
    this.storageKey = "smartdrop_lpu_items_v2";
    this.items = this.loadItems();
    this.currentFilter = "all";
    this.currentLocation = "all";
    this.searchQuery = "";
  }

  loadItems() {
    const saved = localStorage.getItem(this.storageKey);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse stored items", e);
      }
    }
    this.saveItems(INITIAL_ITEMS);
    return [...INITIAL_ITEMS];
  }

  saveItems(items) {
    localStorage.setItem(this.storageKey, JSON.stringify(items));
  }

  addItem(item) {
    this.items.unshift(item);
    this.saveItems(this.items);
    if (window.UniStore) UniStore.saveReport(item).catch(err => showToast(err.message, "warning"));
  }

  updateItemStatus(id, newStatus) {
    const item = this.items.find(i => i.id === id);
    if (item) {
      item.status = newStatus;
      this.saveItems(this.items);
      if (window.UniStore) UniStore.updateStatus(id, newStatus).catch(err => showToast(err.message, "warning"));
    }
  }

  getFilteredItems() {
    return this.items.filter(item => {
      // Filter by status
      const matchesStatus =
        this.currentFilter === "all" ||
        item.status === this.currentFilter;

      // Filter by location zone
      const matchesLocation =
        this.currentLocation === "all" ||
        item.zone === this.currentLocation;

      // Filter by search query
      const q = this.searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.regNo && item.regNo.includes(q)) ||
        item.id.toLowerCase().includes(q);

      return matchesStatus && matchesLocation && matchesSearch;
    });
  }
}

const state = new StateManager();

// Signed-in student context and logout.
const signedInStudent = window.UniStore ? UniStore.currentUser() : null;
if (!signedInStudent) window.location.replace("welcome.html");
const signedInLabel = document.getElementById("signedInUser");
if (signedInLabel && signedInStudent) signedInLabel.textContent = `Hi, ${signedInStudent.name}`;
const logoutControl = document.getElementById("logoutBtn");
if (logoutControl) logoutControl.addEventListener("click", () => UniStore.logout());


// --- DOM Elements ---
const itemsGrid = document.getElementById("itemsGrid");
const searchInput = document.getElementById("searchInput");
const filterBtns = document.querySelectorAll(".filter-btn");
const locationFilter = document.getElementById("locationFilter");
const themeToggle = document.getElementById("themeToggle");

// Modal Elements
const reportModal = document.getElementById("reportModal");
const openReportModalBtn = document.getElementById("openReportModalBtn");
const closeReportModalBtn = document.getElementById("closeReportModalBtn");
const cancelReportBtn = document.getElementById("cancelReportBtn");
const reportLostForm = document.getElementById("reportLostForm");

const claimModal = document.getElementById("claimModal");
const closeClaimModalBtn = document.getElementById("closeClaimModalBtn");
const claimBody = document.getElementById("claimBody");

// Kiosk Elements
const presetBtns = document.querySelectorAll(".preset-item-card");
const customItemName = document.getElementById("customItemName");
const kioskPodLocation = document.getElementById("kioskPodLocation");
const startScanBtn = document.getElementById("startScanBtn");
const depositToVaultBtn = document.getElementById("depositToVaultBtn");
const scanLaser = document.getElementById("scanLaser");
const chamberCenterContent = document.getElementById("chamberCenterContent");
const terminalLogs = document.getElementById("terminalLogs");

// Chrono Matcher Elements
const matchItemInput = document.getElementById("matchItemInput");
const matchLocationInput = document.getElementById("matchLocationInput");
const matchTimeInput = document.getElementById("matchTimeInput");
const runMatchEngineBtn = document.getElementById("runMatchEngineBtn");
const matcherResults = document.getElementById("matcherResults");

// Design Thinking Tabs
const dtTabs = document.querySelectorAll(".dt-tab-btn");
const dtContents = document.querySelectorAll(".dt-tab-content");

// Toast Container
const toastContainer = document.getElementById("toastContainer");

// --- Helper Functions ---
function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  
  let icon = "fa-info-circle";
  if (type === "success") icon = "fa-circle-check";
  if (type === "warning") icon = "fa-triangle-exclamation";

  toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(100%)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// --- Render Items Feed ---
function renderFeed() {
  const items = state.getFilteredItems();
  itemsGrid.innerHTML = "";

  if (items.length === 0) {
    itemsGrid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--text-dim);">
        <i class="fa-solid fa-folder-open" style="font-size: 3rem; margin-bottom: 14px; opacity: 0.3;"></i>
        <h3>No items match your criteria</h3>
        <p>Try clearing filters or search terms.</p>
      </div>
    `;
    return;
  }

  items.forEach(item => {
    const card = document.createElement("div");
    card.className = "item-card";

    let badgeClass = "lost";
    let badgeLabel = "Reported Lost";
    let badgeIcon = "fa-circle-question";

    if (item.status === "vault") {
      badgeClass = "vault";
      badgeLabel = "In Smart Vault";
      badgeIcon = "fa-vault";
    } else if (item.status === "claimed") {
      badgeClass = "claimed";
      badgeLabel = "Returned to Owner";
      badgeIcon = "fa-circle-check";
    }

    card.innerHTML = `
      <div class="item-badge-row">
        <span class="status-badge ${badgeClass}">
          <i class="fa-solid ${badgeIcon}"></i> ${badgeLabel}
        </span>
        <span class="item-id-tag">${item.id}</span>
      </div>

      ${item.photo ? `<img class="item-photo" src="${item.photo}" alt="Photo of ${item.title}">` : `<div class="item-icon-box"><i class="fa-solid ${item.icon || 'fa-box'}"></i></div>`}

      <h3 class="item-title">${item.title}</h3>
      <p class="item-desc">${item.description}</p>

      <div class="item-meta-list">
        <span><i class="fa-solid fa-location-dot"></i> <strong>Location:</strong> ${item.location}</span>
        <span><i class="fa-solid fa-clock"></i> <strong>Reported:</strong> ${item.timestamp}</span>
        ${item.lockerNo ? `<span><i class="fa-solid fa-lock"></i> <strong>Physical Pod:</strong> ${item.lockerNo}</span>` : ''}
        ${item.regNo ? `<span><i class="fa-solid fa-id-card"></i> <strong>OCR Tag:</strong> Reg ID ***${item.regNo.slice(-4)}</span>` : ''}
      </div>

      <div class="item-card-actions">
        ${item.status === "vault" ? `
          <button class="btn btn-primary btn-block claim-btn" data-id="${item.id}">
            <i class="fa-solid fa-key"></i> Claim from Vault
          </button>
        ` : item.status === "lost" ? `
          <button class="btn btn-secondary btn-block match-assist-btn" data-title="${item.title}" data-loc="${item.zone}">
            <i class="fa-solid fa-wand-magic-sparkles"></i> Check Matches
          </button>
        ` : `
          <button class="btn btn-secondary btn-block" disabled>
            <i class="fa-solid fa-check-double"></i> Item Safely Reclaimed
          </button>
        `}
      </div>
    `;

    itemsGrid.appendChild(card);
  });

  // Attach event listeners to Claim buttons
  document.querySelectorAll(".claim-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const id = e.currentTarget.getAttribute("data-id");
      openClaimChallenge(id);
    });
  });

  // Attach event listeners to Match Assist buttons
  document.querySelectorAll(".match-assist-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const title = e.currentTarget.getAttribute("data-title");
      const loc = e.currentTarget.getAttribute("data-loc");
      matchItemInput.value = title;
      matchLocationInput.value = loc;
      document.getElementById("matcher").scrollIntoView({ behavior: "smooth" });
      runMatchEngine();
    });
  });
}

// --- Filter & Search Handlers ---
filterBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    filterBtns.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    state.currentFilter = btn.getAttribute("data-filter");
    renderFeed();
  });
});

locationFilter.addEventListener("change", (e) => {
  state.currentLocation = e.target.value;
  renderFeed();
});

searchInput.addEventListener("input", (e) => {
  state.searchQuery = e.target.value;
  renderFeed();
});

// --- Theme Toggle ---
themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("light-theme");
  const isLight = document.body.classList.contains("light-theme");
  themeToggle.innerHTML = isLight ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
  localStorage.setItem("smartdrop_theme", isLight ? "light" : "dark");
});

// Restore Theme
if (localStorage.getItem("smartdrop_theme") === "light") {
  document.body.classList.add("light-theme");
  themeToggle.innerHTML = '<i class="fa-solid fa-sun"></i>';
}

// --- Lost item photo upload and preview ---
const lostItemPhotoInput = document.getElementById("lostItemPhoto");
const lostItemPhotoPreview = document.getElementById("lostItemPhotoPreview");
const lostItemPhotoPreviewImage = document.getElementById("lostItemPhotoPreviewImage");
const removeLostItemPhotoBtn = document.getElementById("removeLostItemPhoto");
let uploadedLostItemPhoto = "";

lostItemPhotoInput.addEventListener("change", () => {
  const file = lostItemPhotoInput.files && lostItemPhotoInput.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showToast("Please choose an image file.", "error");
    lostItemPhotoInput.value = "";
    return;
  }
  if (file.size > 4 * 1024 * 1024) {
    showToast("Please choose an image smaller than 4 MB.", "error");
    lostItemPhotoInput.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    uploadedLostItemPhoto = reader.result;
    lostItemPhotoPreviewImage.src = uploadedLostItemPhoto;
    lostItemPhotoPreview.hidden = false;
  };
  reader.readAsDataURL(file);
});

removeLostItemPhotoBtn.addEventListener("click", () => {
  uploadedLostItemPhoto = "";
  lostItemPhotoInput.value = "";
  lostItemPhotoPreviewImage.removeAttribute("src");
  lostItemPhotoPreview.hidden = true;
});

// --- Report Lost Item Modal Logic ---
openReportModalBtn.addEventListener("click", () => {
  reportModal.classList.add("open");
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  document.getElementById("lostDateTime").value = now.toISOString().slice(0, 16);
});

function closeReportModal() {
  reportModal.classList.remove("open");
  reportLostForm.reset();
  uploadedLostItemPhoto = "";
  lostItemPhotoPreviewImage.removeAttribute("src");
  lostItemPhotoPreview.hidden = true;
}

closeReportModalBtn.addEventListener("click", closeReportModal);
cancelReportBtn.addEventListener("click", closeReportModal);

reportLostForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const name = document.getElementById("lostItemName").value.trim();
  const cat = document.getElementById("lostCategory").value;
  const loc = document.getElementById("lostLocation").value;
  const dt = document.getElementById("lostDateTime").value;
  const desc = document.getElementById("lostDescription").value.trim();
  const student = document.getElementById("ownerName").value.trim();
  const reg = document.getElementById("ownerReg").value.trim();

  let icon = "fa-box";
  if (cat === "Electronics") icon = "fa-headphones";
  if (cat === "ID & Documents") icon = "fa-id-card";
  if (cat === "Stationery") icon = "fa-calculator";
  if (cat === "Personal Belongings") icon = "fa-bottle-water";

  const newItem = {
    id: `SD-${Math.floor(1000 + Math.random() * 9000)}`,
    title: name,
    category: cat,
    status: "lost",
    location: loc,
    zone: loc,
    timestamp: "Just now",
    description: desc,
    icon: icon,
    photo: uploadedLostItemPhoto || null,
    lockerNo: null,
    hiddenVerification: `Owner: ${student} (Reg: ${reg}). Verifier notes: ${desc}`,
    reportedBy: `${student} (Reg: ${reg})`
  };

  state.addItem(newItem);
  closeReportModal();
  renderFeed();
  showToast(`Lost item "${name}" posted! Campus Chrono-Matching active.`, "success");
});

// --- Ownership Challenge & Claim Verification ---
function openClaimChallenge(itemId) {
  const item = state.items.find(i => i.id === itemId);
  if (!item) return;

  claimBody.innerHTML = `
    <div class="claim-item-summary">
      <div class="item-icon-box" style="margin-bottom:0;">
        <i class="fa-solid ${item.icon || 'fa-box'}"></i>
      </div>
      <div>
        <h4 style="font-size: 1.1rem; margin-bottom: 2px;">${item.title}</h4>
        <p style="font-size: 0.85rem; color: var(--text-muted);">${item.location} • ${item.lockerNo || 'Vault Pod'}</p>
      </div>
    </div>

    <div class="quote-box" style="margin-bottom: 18px;">
      <p style="font-size:0.88rem;"><strong>Anti-Theft Protocol:</strong> To prevent false claims on campus, describe unique identifying marks (e.g., custom sticker, last 4 digits of registration/serial number, or passcode).</p>
    </div>

    <form id="challengeForm">
      <div class="form-group" style="margin-bottom: 16px;">
        <label>Your Name *</label>
        <input type="text" id="claimantName" required placeholder="Enter your full name">
      </div>
      <div class="form-group" style="margin-bottom: 16px;">
        <label>LPU Registration Number *</label>
        <input type="number" id="claimantReg" required placeholder="e.g., 12408921">
      </div>
      <div class="form-group" style="margin-bottom: 20px;">
        <label>Ownership Challenge: Describe Hidden Details *</label>
        <textarea id="challengeAnswer" rows="2" required placeholder="Describe non-public stickers, serial numbers, case color, or unique scratches..."></textarea>
      </div>

      <button type="submit" class="btn btn-primary btn-block">
        <i class="fa-solid fa-fingerprint"></i> Validate Proof & Unlock Locker
      </button>
    </form>
  `;

  claimModal.classList.add("open");

  document.getElementById("challengeForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const claimant = document.getElementById("claimantName").value.trim();
    const reg = document.getElementById("claimantReg").value.trim();

    // Generate simulated unlock token
    const otp = Math.floor(100000 + Math.random() * 900000);

    claimBody.innerHTML = `
      <div class="claim-qr-pass">
        <div style="font-size: 0.85rem; font-weight: 700; color: #16a34a; letter-spacing: 0.5px; text-transform: uppercase;">
          <i class="fa-solid fa-circle-check"></i> Ownership Verified by AI
        </div>
        <div class="qr-mock-code">
          <i class="fa-solid fa-qrcode"></i>
        </div>
        <div style="font-family: var(--font-mono); font-size: 1.4rem; font-weight: 800; letter-spacing: 3px; color: #0f172a;">
          PIN: ${otp}
        </div>
        <p style="font-size: 0.85rem; color: #64748b; margin: 0;">
          Scan this QR or enter PIN at <strong>${item.lockerNo}</strong> (${item.location}) to unlock compartment. Pass expires in 15 mins.
        </p>
      </div>

      <div style="margin-top: 20px; display: flex; gap: 10px;">
        <button id="simulateLockerOpenBtn" class="btn btn-success btn-block">
          <i class="fa-solid fa-lock-open"></i> Simulate Physical Door Release
        </button>
      </div>
    `;

    document.getElementById("simulateLockerOpenBtn").addEventListener("click", () => {
      state.updateItemStatus(item.id, "claimed");
      claimModal.classList.remove("open");
      renderFeed();
      showToast(`Locker ${item.lockerNo} unlocked! Item handed over to ${claimant} (${reg}).`, "success");
    });
  });
}

closeClaimModalBtn.addEventListener("click", () => {
  claimModal.classList.remove("open");
});

// --- Kiosk Scanner Simulator Logic ---
let activePreset = "idcard";

const PRESET_DATA = {
  idcard: {
    title: "LPU Student Identity Card",
    icon: "fa-id-card",
    regNo: "1240" + Math.floor(1000 + Math.random() * 9000),
    category: "ID & Documents",
    logs: [
      "> Object recognized: Polyvinyl Plastic ID Card (Confidence: 99.4%)",
      "> OCR Scanning header: 'Lovely Professional University, Punjab'",
      "> Extracted Registration No: [Reg ID Auto-Detected]",
      "> Cross-matching with LPU UMS student directory...",
      "> Owner profile matched! Push notification queued to student UMS mail."
    ]
  },
  airpods: {
    title: "Apple AirPods Pro (White)",
    icon: "fa-headphones",
    regNo: null,
    category: "Electronics",
    logs: [
      "> Object recognized: Wireless Audio Case (Apple H1/H2 architecture)",
      "> Optical scratch & serial analysis initiated...",
      "> Detecting unique micro-abrasions on hinge for verification hash.",
      "> Chrono-match query: 2 active 'Lost Earbuds' reports in this sector.",
      "> High probability correlation found!"
    ]
  },
  calculator: {
    title: "Casio fx-991CW Scientific Calculator",
    icon: "fa-calculator",
    regNo: null,
    category: "Stationery",
    logs: [
      "> Object recognized: Engineering Scientific Calculator",
      "> OCR text match: 'CASIO fx-991CW ClassWiz 540 Functions'",
      "> Solar panel check: Functional.",
      "> Cataloging visual characteristics for anti-fraud challenge."
    ]
  },
  bottle: {
    title: "Milton Thermosteel Insulated Flask",
    icon: "fa-bottle-water",
    regNo: null,
    category: "Personal Belongings",
    logs: [
      "> Object recognized: Stainless Steel Vacuum Insulated Bottle",
      "> Color classification: Matte Cobalt Blue / Steel Cap",
      "> Visual marker detected: Vinyl sticker on lower cylinder.",
      "> Hash stored in tamper-proof registry."
    ]
  }
};

presetBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    presetBtns.forEach(b => b.classList.remove("selected"));
    btn.classList.add("selected");
    activePreset = btn.getAttribute("data-preset");
    customItemName.value = "";
    updateChamberPreview();
  });
});

customItemName.addEventListener("input", (e) => {
  if (e.target.value.trim().length > 0) {
    presetBtns.forEach(b => b.classList.remove("selected"));
    activePreset = "custom";
    chamberCenterContent.innerHTML = `
      <i class="fa-solid fa-box-open" style="font-size: 3rem; color: #818cf8; margin-bottom: 10px;"></i>
      <h4 style="font-size: 1.1rem; color: #fff;">${e.target.value}</h4>
      <p style="font-size: 0.82rem; color: var(--text-dim);">Custom Item in Tray</p>
    `;
  }
});

function updateChamberPreview() {
  if (activePreset === "custom") return;
  const p = PRESET_DATA[activePreset];
  chamberCenterContent.innerHTML = `
    <i class="fa-solid ${p.icon}" style="font-size: 3.5rem; color: #818cf8; margin-bottom: 12px;"></i>
    <h4 style="font-size: 1.1rem; color: #fff;">${p.title}</h4>
    <p style="font-size: 0.82rem; color: var(--text-dim);">${p.category} • Placed on Tray</p>
  `;
}

// Select default
if (presetBtns[0]) presetBtns[0].click();

let scannedItemData = null;

startScanBtn.addEventListener("click", () => {
  startScanBtn.disabled = true;
  depositToVaultBtn.disabled = true;
  scanLaser.classList.add("scanning");

  terminalLogs.innerHTML = `
    <p class="term-line info">> [T+0.00s] Multi-angle optical sensors initiated...</p>
  `;

  let p = PRESET_DATA[activePreset];
  if (activePreset === "custom") {
    const val = customItemName.value.trim() || "Unspecified Campus Item";
    p = {
      title: val,
      icon: "fa-box",
      category: "Personal Belongings",
      logs: [
        `> Object recognized: Categorized as ${val}`,
        "> Computing 3D dimensional bounding box...",
        "> Surface texture & color profile cataloged.",
        "> Storing item fingerprint in cloud registry."
      ]
    };
  }

  // Simulate progressive OCR terminal output
  let delay = 400;
  p.logs.forEach((logText, idx) => {
    setTimeout(() => {
      const pElem = document.createElement("p");
      pElem.className = idx === p.logs.length - 1 ? "term-line success" : "term-line";
      pElem.textContent = logText;
      terminalLogs.appendChild(pElem);
      terminalLogs.scrollTop = terminalLogs.scrollHeight;
    }, delay);
    delay += 500;
  });

  setTimeout(() => {
    scanLaser.classList.remove("scanning");
    startScanBtn.disabled = false;
    depositToVaultBtn.disabled = false;

    const loc = kioskPodLocation.value;
    const lockerNum = Math.floor(1 + Math.random() * 16);

    scannedItemData = {
      id: `SD-${Math.floor(1000 + Math.random() * 9000)}`,
      title: p.title,
      category: p.category,
      status: "vault",
      location: loc,
      zone: loc.split(" ")[0] === "Central" ? "Central Library" : loc.split(" ")[0] === "Block" ? "Block 34 (CSE/IT)" : "Uni-Mall",
      timestamp: "Just now",
      description: `Autonomous scan at ${loc}. Ready for automated claim.`,
      icon: p.icon,
      lockerNo: `Locker #${lockerNum < 10 ? '0' + lockerNum : lockerNum}`,
      regNo: p.regNo || null,
      hiddenVerification: `Scanned at ${loc}. Verifier challenge requires matching exact visual descriptors.`,
      reportedBy: `UNIFind Autonomous Pod`
    };

    const finalLine = document.createElement("p");
    finalLine.className = "term-line highlight";
    finalLine.textContent = `> Assigned to ${scannedItemData.lockerNo}. Ready for automated lock engagement.`;
    terminalLogs.appendChild(finalLine);
    terminalLogs.scrollTop = terminalLogs.scrollHeight;

    showToast("AI Scan Complete! Click 'Secure in Vault Locker' to store.", "success");
  }, delay + 200);
});

depositToVaultBtn.addEventListener("click", () => {
  if (!scannedItemData) return;

  state.addItem(scannedItemData);
  depositToVaultBtn.disabled = true;

  terminalLogs.innerHTML += `
    <p class="term-line success">> [LOCK ENGAGED] Solenoid latch closed securely.</p>
    <p class="term-line info">> Item live on campus stream: ID ${scannedItemData.id}</p>
  `;
  terminalLogs.scrollTop = terminalLogs.scrollHeight;

  renderFeed();
  showToast(`Secured in ${scannedItemData.lockerNo}! Broadcasted to students.`, "success");

  // Scroll to feed to see the newly added item
  setTimeout(() => {
    document.getElementById("feed").scrollIntoView({ behavior: "smooth" });
  }, 1000);
});

// --- Spatio-Temporal AI Chrono-Match Logic ---
async function runMatchEngine() {
  const query = matchItemInput.value.trim();
  const loc = (matchLocationInput.value || "").trim();
  if (!query) { showToast("Please enter an item description first", "warning"); return; }
  matcherResults.innerHTML = '<div class="match-placeholder"><i class="fa-solid fa-brain"></i><h4>AI is analysing reports…</h4><p>Comparing the description with active campus reports.</p></div>';
  try {
    const result = await UniStore.match(query, loc);
    const best = result.matches && result.matches[0];
    if (!best) {
      matcherResults.innerHTML = `<div class="match-placeholder"><i class="fa-solid fa-satellite-dish" style="color:var(--accent-amber);"></i><h4>No Relevant Item Found Yet</h4><p>No active report was similar enough to "${query.replace(/[<>]/g,'')}". Try adding more identifying details.</p><small>Engine: ${result.engine}</small></div>`;
      return;
    }
    const bestMatch = best.item;
    const isInVault = bestMatch.status === "vault";
    matcherResults.innerHTML = `
      <div class="match-result-card">
        <span class="match-score-badge"><i class="fa-solid fa-bolt"></i> ${best.score}% Similarity</span>
        <h4 style="font-size:1.2rem;margin-bottom:6px;">${String(bestMatch.title||'').replace(/[<>]/g,'')}</h4>
        <p style="font-size:.88rem;color:var(--text-muted);margin-bottom:12px;">${String(bestMatch.description||'No additional description provided.').replace(/[<>]/g,'')}</p>
        <div style="font-size:.82rem;color:var(--text-dim);display:flex;flex-direction:column;gap:4px;margin-bottom:16px;">
          <span><i class="fa-solid fa-location-crosshairs"></i> Reported at: <strong>${String(bestMatch.location||'Not provided').replace(/[<>]/g,'')}</strong></span>
          <span><i class="fa-solid fa-box"></i> Status: <strong>${isInVault?'Available in Smart Vault':'Open lost-item report'}</strong></span>
          ${isInVault?`<span><i class="fa-solid fa-vault"></i> Physical Pod: <strong>${bestMatch.lockerNo||'Vault'}</strong></span>`:''}
          <span><i class="fa-solid fa-clock"></i> Timestamp: <strong>${bestMatch.timestamp||'Not provided'}</strong></span>
        </div>
        ${isInVault?`<button class="btn btn-primary btn-block claim-btn" data-id="${bestMatch.id}"><i class="fa-solid fa-shield-halved"></i> Solve Ownership Challenge & Claim</button>`:`<p style="font-size:.82rem;color:var(--text-muted);">This is a potential match. Verify ownership before recovery.</p>`}
        <small style="color:var(--text-muted);display:block;margin-top:10px;">Analysis: ${result.engine}${result.ai_model?' · semantic AI model':''}</small>
      </div>`;
    const claimButton=matcherResults.querySelector('.claim-btn');
    if(claimButton) claimButton.addEventListener('click',()=>openClaimChallenge(bestMatch.id));
    if(result.notice) showToast(result.notice,'warning');
  } catch(err) {
    matcherResults.innerHTML = `<div class="match-placeholder"><h4>Could not connect to the backend</h4><p>${err.message}</p><p>Start the Flask server using the included run instructions, then refresh this page.</p></div>`;
  }
}
runMatchEngineBtn.addEventListener("click", runMatchEngine);

// --- Interactive Campus Map Nodes ---
document.querySelectorAll(".map-node").forEach(node => {
  node.addEventListener("click", () => {
    const vault = node.getAttribute("data-vault");
    showToast(`Inspecting ${vault}`, "info");

    if (vault.includes("Block 34")) {
      locationFilter.value = "Block 34 (CSE/IT)";
    } else if (vault.includes("Central Library")) {
      locationFilter.value = "Central Library";
    } else if (vault.includes("Uni-Mall")) {
      locationFilter.value = "Uni-Mall";
    }

    state.currentLocation = locationFilter.value;
    renderFeed();
    document.getElementById("feed").scrollIntoView({ behavior: "smooth" });
  });
});

// --- Design Thinking Tab Switching ---
dtTabs.forEach(tab => {
  tab.addEventListener("click", () => {
    dtTabs.forEach(t => t.classList.remove("active"));
    dtContents.forEach(c => c.classList.remove("active"));

    tab.classList.add("active");
    const targetId = tab.getAttribute("data-tab");
    document.getElementById(targetId).classList.add("active");
  });
});

// --- Initial Render ---
document.addEventListener("DOMContentLoaded", async () => {
  if (signedInStudent) {
    const nameField = document.getElementById("ownerName");
    const regField = document.getElementById("ownerReg");
    if (nameField) nameField.value = signedInStudent.name;
    if (regField) regField.value = signedInStudent.regNo;
  }
  try {
    const serverItems = await UniStore.getItems();
    if (serverItems.length) { state.items = serverItems; state.saveItems(state.items); }
    else { for (const item of state.items) await UniStore.saveReport(item); }
  } catch (err) { showToast('Backend connection failed. Please start Flask server.', 'warning'); }
  renderFeed();
});
