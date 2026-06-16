// State Management
let state = {
    updates: [],
    selectedId: null,
    filters: {
        search: '',
        type: 'all'
    },
    isFetching: false
};

// SVG Progress Ring Constants
const RING_RADIUS = 12;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

// DOM Elements
const elements = {
    refreshBtn: document.getElementById('refresh-btn'),
    refreshIcon: document.getElementById('refresh-icon'),
    connectionDot: document.getElementById('connection-dot'),
    connectionText: document.getElementById('connection-text'),
    searchInput: document.getElementById('search-input'),
    clearSearch: document.getElementById('clear-search'),
    filterPills: document.querySelectorAll('.filter-pill'),
    visibleCount: document.getElementById('visible-count'),
    totalCount: document.getElementById('total-count'),
    lastSyncedTime: document.getElementById('last-synced-time'),
    
    // States
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    emptyState: document.getElementById('empty-state'),
    timelineList: document.getElementById('timeline-list'),
    retryBtn: document.getElementById('retry-btn'),
    
    // Composer
    noSelectionMsg: document.getElementById('no-selection-msg'),
    composerActive: document.getElementById('composer-active'),
    composerType: document.getElementById('composer-update-type'),
    composerDate: document.getElementById('composer-update-date'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCounter: document.getElementById('char-counter'),
    progressCircle: document.getElementById('progress-ring-circle'),
    tweetLinksWarning: document.getElementById('tweet-links-warning'),
    copyTweetBtn: document.getElementById('copy-tweet-btn'),
    tweetBtn: document.getElementById('tweet-btn'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toast-message')
};

// Initial Setup
document.addEventListener('DOMContentLoaded', () => {
    initProgressRing();
    fetchUpdates();
    setupEventListeners();
});

// Progress Ring Initialization
function initProgressRing() {
    if (elements.progressCircle) {
        elements.progressCircle.style.strokeDasharray = `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;
        elements.progressCircle.style.strokeDashoffset = RING_CIRCUMFERENCE;
    }
}

// Fetch Data
async function fetchUpdates(forceRefresh = false) {
    if (state.isFetching) return;
    
    setLoading(true);
    
    try {
        const url = forceRefresh ? '/api/releases?refresh=true' : '/api/releases';
        const response = await fetch(url);
        const result = await response.json();
        
        if (result.success) {
            state.updates = result.data || [];
            updateSyncedTime(result.last_fetched);
            renderTimeline();
            
            // Mark online status
            setConnectionStatus(true);
        } else {
            showError(result.error || "Failed to load updates.");
            setConnectionStatus(false);
        }
    } catch (err) {
        showError("Network error. Please check if the Flask server is running.");
        setConnectionStatus(false);
    } finally {
        setLoading(false);
    }
}

// UI State Toggles
function setLoading(loading) {
    state.isFetching = loading;
    if (loading) {
        elements.refreshIcon.classList.add('spinning');
        elements.refreshBtn.disabled = true;
        elements.loadingState.style.display = 'flex';
        elements.errorState.style.display = 'none';
        elements.emptyState.style.display = 'none';
        elements.timelineList.style.display = 'none';
    } else {
        elements.refreshIcon.classList.remove('spinning');
        elements.refreshBtn.disabled = false;
        elements.loadingState.style.display = 'none';
    }
}

function showError(msg) {
    elements.errorMessage.textContent = msg;
    elements.errorState.style.display = 'flex';
    elements.timelineList.style.display = 'none';
    elements.emptyState.style.display = 'none';
    elements.loadingState.style.display = 'none';
}

function setConnectionStatus(online) {
    if (online) {
        elements.connectionDot.className = 'dot online';
        elements.connectionText.textContent = 'Connected';
    } else {
        elements.connectionDot.className = 'dot offline';
        elements.connectionText.textContent = 'Offline';
    }
}

function updateSyncedTime(timestamp) {
    if (!timestamp) {
        elements.lastSyncedTime.textContent = 'Never';
        return;
    }
    const date = new Date(timestamp * 1000);
    elements.lastSyncedTime.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// Event Listeners
function setupEventListeners() {
    // Refresh Button
    elements.refreshBtn.addEventListener('click', () => fetchUpdates(true));
    elements.retryBtn.addEventListener('click', () => fetchUpdates(true));
    
    // Search Input
    elements.searchInput.addEventListener('input', (e) => {
        state.filters.search = e.target.value;
        elements.clearSearch.style.display = e.target.value ? 'block' : 'none';
        renderTimeline();
    });
    
    elements.clearSearch.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.filters.search = '';
        elements.clearSearch.style.display = 'none';
        renderTimeline();
    });
    
    // Filter Pills
    elements.filterPills.forEach(pill => {
        pill.addEventListener('click', (e) => {
            elements.filterPills.forEach(p => p.classList.remove('active'));
            
            // Handle clicking inner elements of a pill (badge or text)
            const targetPill = e.target.closest('.filter-pill');
            targetPill.classList.add('active');
            
            state.filters.type = targetPill.getAttribute('data-type');
            renderTimeline();
        });
    });
    
    // Tweet Composer Events
    elements.tweetTextarea.addEventListener('input', updateCharCounter);
    
    elements.copyTweetBtn.addEventListener('click', copyTweetToClipboard);
    elements.tweetBtn.addEventListener('click', shareOnTwitter);
}

// Timeline Filter & Grouping Logic
function getFilteredUpdates() {
    return state.updates.filter(update => {
        // Search filter
        const matchesSearch = !state.filters.search || 
            update.type.toLowerCase().includes(state.filters.search.toLowerCase()) ||
            update.content_text.toLowerCase().includes(state.filters.search.toLowerCase()) ||
            update.date.toLowerCase().includes(state.filters.search.toLowerCase());
            
        // Type filter
        const matchesType = state.filters.type === 'all' || 
            update.type.toLowerCase() === state.filters.type.toLowerCase();
            
        return matchesSearch && matchesType;
    });
}

function groupUpdatesByDate(filteredUpdates) {
    const groups = {};
    filteredUpdates.forEach(update => {
        if (!groups[update.date]) {
            groups[update.date] = [];
        }
        groups[update.date].push(update);
    });
    return groups;
}

// Render Timeline
function renderTimeline() {
    const filtered = getFilteredUpdates();
    elements.totalCount.textContent = state.updates.length;
    elements.visibleCount.textContent = filtered.length;
    
    if (state.updates.length === 0) {
        // Keep loading or error if those are active
        return;
    }
    
    if (filtered.length === 0) {
        elements.emptyState.style.display = 'flex';
        elements.timelineList.style.display = 'none';
        return;
    }
    
    elements.emptyState.style.display = 'none';
    elements.timelineList.style.display = 'block';
    elements.timelineList.innerHTML = '';
    
    const groups = groupUpdatesByDate(filtered);
    
    // Object.keys preserves insertion order. Since feed is reverse chronological,
    // keys will be in reverse chronological order.
    for (const date in groups) {
        const groupEl = document.createElement('div');
        groupEl.className = 'timeline-group';
        
        // Date indicator node
        const nodeEl = document.createElement('div');
        nodeEl.className = 'timeline-date-node';
        groupEl.appendChild(nodeEl);
        
        // Date header
        const headerEl = document.createElement('h3');
        headerEl.className = 'timeline-date-header';
        headerEl.innerHTML = `${date}`;
        groupEl.appendChild(headerEl);
        
        // Items list container
        const itemsContainer = document.createElement('div');
        itemsContainer.className = 'timeline-items';
        
        groups[date].forEach(update => {
            const cardEl = document.createElement('div');
            const typeClass = `type-${update.type.toLowerCase()}`;
            const isSelected = state.selectedId === update.id;
            
            cardEl.className = `timeline-card ${typeClass} ${isSelected ? 'selected' : ''}`;
            cardEl.dataset.id = update.id;
            
            cardEl.innerHTML = `
                <div class="card-header">
                    <div class="badge-wrapper">
                        <span class="update-type-badge ${update.type.toLowerCase()}">${update.type}</span>
                    </div>
                    <a href="${update.link}" target="_blank" class="card-link" title="Open official release note link" onclick="event.stopPropagation();">
                        <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    </a>
                </div>
                <div class="card-body">
                    ${update.content_html}
                </div>
                <div class="selection-ring-indicator">
                    <i class="fa-solid fa-circle-check"></i>
                </div>
            `;
            
            // Add click listener
            cardEl.addEventListener('click', () => selectUpdate(update));
            
            itemsContainer.appendChild(cardEl);
        });
        
        groupEl.appendChild(itemsContainer);
        elements.timelineList.appendChild(groupEl);
    }
}

// Select Update & Pre-fill Composer
function selectUpdate(update) {
    // If clicking already selected, keep it, just update selection in DOM
    const prevSelected = document.querySelector('.timeline-card.selected');
    if (prevSelected) {
        prevSelected.classList.remove('selected');
    }
    
    state.selectedId = update.id;
    const newSelected = document.querySelector(`.timeline-card[data-id="${update.id}"]`);
    if (newSelected) {
        newSelected.classList.add('selected');
    }
    
    // Activate Composer
    elements.noSelectionMsg.style.display = 'none';
    elements.composerActive.style.display = 'flex';
    
    // Set Composer details
    elements.composerType.className = `update-type-badge ${update.type.toLowerCase()}`;
    elements.composerType.textContent = update.type;
    elements.composerDate.textContent = update.date;
    
    // Generate pre-filled Tweet
    const tweetText = generateTweetText(update);
    elements.tweetTextarea.value = tweetText;
    
    updateCharCounter();
}

// Generate Tweet Text Helper
function generateTweetText(update) {
    // Template:
    // 🚀 BigQuery Feature ([Date]): [Snippet text...]
    // 
    // Details: [Link]
    // #GoogleCloud #BigQuery
    
    const emojiMap = {
        'feature': '🚀',
        'issue': '⚠️',
        'deprecated': '🛑',
        'general': '📢',
        'changed': '🔄'
    };
    
    const emoji = emojiMap[update.type.toLowerCase()] || '📢';
    const header = `${emoji} BigQuery ${update.type} (${update.date}): `;
    const footer = `\n\nDetails: ${update.link}\n#GoogleCloud #BigQuery`;
    
    // Let's determine how many characters are left for the snippet.
    // Twitter handles URLs by shortening them to a standard t.co link which is 23 characters.
    // So the length of the link in the tweet should be treated as exactly 23 characters.
    const headerLen = header.length;
    const footerLenWithoutLink = footer.length - update.link.length;
    const linkLenInTweet = 23;
    const totalFixedLen = headerLen + footerLenWithoutLink + linkLenInTweet;
    
    const maxSnippetLen = 280 - totalFixedLen - 5; // -5 for buffer/ellipses
    
    let snippet = update.content_text;
    if (snippet.length > maxSnippetLen) {
        snippet = snippet.substring(0, maxSnippetLen - 3) + '...';
    }
    
    return `${header}"${snippet}"${footer}`;
}

// Calculate Tweet Character Length with X/Twitter rules (URLs = 23 chars)
function calculateTweetLength(text) {
    // Regex to find URLs
    const urlRegex = /https?:\/\/[^\s]+/g;
    let length = text.length;
    
    const urls = text.match(urlRegex) || [];
    urls.forEach(url => {
        // Subtract actual url length and add 23
        length = length - url.length + 23;
    });
    
    return length;
}

// Update Character Counter and SVG Circle
function updateCharCounter() {
    const text = elements.tweetTextarea.value;
    const tweetLength = calculateTweetLength(text);
    const charsRemaining = 280 - tweetLength;
    
    elements.charCounter.textContent = charsRemaining;
    
    // Update Warning Classes
    elements.charCounter.className = '';
    if (charsRemaining < 0) {
        elements.charCounter.classList.add('exceeded');
    } else if (charsRemaining <= 20) {
        elements.charCounter.classList.add('warning');
    }
    
    // Show links warning if textarea has links
    const hasLink = /https?:\/\/[^\s]+/.test(text);
    elements.tweetLinksWarning.style.display = hasLink ? 'flex' : 'none';
    
    // Update SVG Progress Circle
    if (elements.progressCircle) {
        const percentage = Math.min(tweetLength / 280, 1);
        const strokeDashoffset = RING_CIRCUMFERENCE - (percentage * RING_CIRCUMFERENCE);
        elements.progressCircle.style.strokeDashoffset = strokeDashoffset;
        
        // Progress Ring Colors
        if (charsRemaining < 0) {
            elements.progressCircle.style.stroke = 'var(--color-issue)';
        } else if (charsRemaining <= 20) {
            elements.progressCircle.style.stroke = 'var(--color-deprecated)';
        } else {
            elements.progressCircle.style.stroke = '#1d9bf0';
        }
    }
}

// Copy to Clipboard
function copyTweetToClipboard() {
    const text = elements.tweetTextarea.value;
    navigator.clipboard.writeText(text).then(() => {
        showToast("Tweet text copied to clipboard!");
    }).catch(err => {
        showToast("Failed to copy. Please select and copy manually.");
    });
}

// Share on Twitter (opens X Web Intent)
function shareOnTwitter() {
    const text = elements.tweetTextarea.value;
    const tweetLength = calculateTweetLength(text);
    
    if (tweetLength > 280) {
        if (!confirm("Your tweet exceeds 280 characters. X may truncate it. Do you want to proceed?")) {
            return;
        }
    }
    
    const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer,width=550,height=420');
}

// Toast Notification Helper
function showToast(message) {
    elements.toastMessage.textContent = message;
    elements.toast.classList.add('show');
    
    setTimeout(() => {
        elements.toast.classList.remove('show');
    }, 3000);
}
