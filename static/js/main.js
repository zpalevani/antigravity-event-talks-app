// JavaScript Logic for BigQuery Release Radar

document.addEventListener('DOMContentLoaded', () => {
  // --- STATE ---
  let releases = [];
  let activeFilter = 'all';
  let searchQuery = '';
  let selectedRelease = null;

  // --- DOM ELEMENTS ---
  const refreshBtn = document.getElementById('refreshBtn');
  const spinnerIcon = refreshBtn.querySelector('.spinner-icon');
  const syncStatus = document.getElementById('syncStatus');
  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const pills = document.querySelectorAll('.filter-pills .pill');
  
  const feedTimeline = document.getElementById('feedTimeline');
  const loadingState = document.getElementById('loadingState');
  const errorState = document.getElementById('errorState');
  const errorMessage = document.getElementById('errorMessage');
  const emptyState = document.getElementById('emptyState');
  
  const retryBtn = document.getElementById('retryBtn');
  const resetFiltersBtn = document.getElementById('resetFiltersBtn');
  
  // Modal Elements
  const tweetModal = document.getElementById('tweetModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const modalDate = document.getElementById('modalDate');
  const modalType = document.getElementById('modalType');
  const modalSnippetText = document.getElementById('modalSnippetText');
  const tweetTextArea = document.getElementById('tweetTextArea');
  const charCount = document.getElementById('charCount');
  const charProgressCircle = document.getElementById('charProgressCircle');
  const postTweetBtn = document.getElementById('postTweetBtn');

  // SVG Icons Helper
  const calendarIcon = `
    <svg class="card-date-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
      <line x1="16" y1="2" x2="16" y2="6"></line>
      <line x1="8" y1="2" x2="8" y2="6"></line>
      <line x1="3" y1="10" x2="21" y2="10"></line>
    </svg>
  `;

  // --- CONTROLLER FUNCTIONS ---

  // Load releases from Flask API
  async function fetchReleases(forceRefresh = false) {
    // Show Loading state
    showState('loading');
    refreshBtn.disabled = true;
    spinnerIcon.classList.add('spin');
    
    const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
    
    try {
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === 'success') {
        releases = data.releases;
        syncStatus.textContent = `Last synced: ${data.last_synced}`;
        
        // Stop spinner and render
        spinnerIcon.classList.remove('spin');
        refreshBtn.disabled = false;
        
        renderTimeline();
      } else {
        throw new Error(data.message || 'Unknown server error');
      }
    } catch (err) {
      console.error(err);
      errorMessage.textContent = err.message || 'Could not connect to the server.';
      showState('error');
      
      spinnerIcon.classList.remove('spin');
      refreshBtn.disabled = false;
    }
  }

  // Helper to show/hide feed states
  function showState(state) {
    loadingState.style.display = 'none';
    errorState.style.display = 'none';
    emptyState.style.display = 'none';
    feedTimeline.style.display = 'none';
    
    if (state === 'loading') {
      loadingState.style.display = 'flex';
    } else if (state === 'error') {
      errorState.style.display = 'flex';
    } else if (state === 'empty') {
      emptyState.style.display = 'flex';
    } else if (state === 'timeline') {
      feedTimeline.style.display = 'flex';
    }
  }

  // Render cards to the timeline
  function renderTimeline() {
    // Filter the releases
    const filtered = releases.filter(item => {
      // 1. Filter by tag type
      const typeLower = item.type.toLowerCase();
      let matchesFilter = false;
      
      if (activeFilter === 'all') {
        matchesFilter = true;
      } else if (activeFilter === 'other') {
        // match items that don't belong to the four standard classes
        matchesFilter = !['feature', 'announcement', 'issue', 'deprecated'].includes(typeLower);
      } else {
        matchesFilter = typeLower === activeFilter;
      }
      
      // 2. Filter by search query
      const contentTextLower = item.content_text.toLowerCase();
      const dateLower = item.date.toLowerCase();
      const matchesSearch = contentTextLower.includes(searchQuery) || dateLower.includes(searchQuery);
      
      return matchesFilter && matchesSearch;
    });

    // Check if results are empty
    if (filtered.length === 0) {
      showState('empty');
      return;
    }

    // Generate HTML for cards
    feedTimeline.innerHTML = '';
    
    filtered.forEach((item, index) => {
      const typeLower = item.type.toLowerCase();
      let tagClass = 'tag-other';
      if (['feature', 'announcement', 'issue', 'deprecated'].includes(typeLower)) {
        tagClass = `tag-${typeLower}`;
      }
      
      const card = document.createElement('article');
      card.className = 'release-card';
      // Fade-in animation delayed slightly per item for cascading effect
      card.style.animationDelay = `${Math.min(index * 0.05, 0.5)}s`;
      
      card.innerHTML = `
        <div class="card-header">
          <div class="card-meta">
            <span class="card-date">${calendarIcon} ${item.date}</span>
            <span class="tag ${tagClass}">${item.type}</span>
          </div>
          <div class="card-actions">
            <button class="btn-card-tweet" data-index="${index}">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
              <span>Tweet Update</span>
            </button>
          </div>
        </div>
        <div class="card-body">
          ${item.content_html}
        </div>
      `;
      
      // Wire up Tweet button for this card
      const tweetBtn = card.querySelector('.btn-card-tweet');
      tweetBtn.addEventListener('click', () => {
        openTweetModal(item);
      });
      
      feedTimeline.appendChild(card);
    });

    showState('timeline');
  }

  // --- TWEET MODAL FUNCTIONS ---

  function openTweetModal(item) {
    selectedRelease = item;
    
    // Set static details
    modalDate.textContent = item.date;
    modalType.textContent = item.type;
    
    // Set tag styling class
    modalType.className = 'tag';
    const typeLower = item.type.toLowerCase();
    if (['feature', 'announcement', 'issue', 'deprecated'].includes(typeLower)) {
      modalType.classList.add(`tag-${typeLower}`);
    } else {
      modalType.classList.add('tag-other');
    }
    
    modalSnippetText.textContent = item.content_text;
    
    // Precompose tweet content
    // Format: BigQuery [Feature] (Jun 17): This feature lets you... {URL}
    const cleanDate = item.date.replace(/, \d{4}/, ''); // E.g. "June 17, 2026" -> "June 17"
    const prefix = `BigQuery [${item.type}] (${cleanDate}): `;
    
    // Determine maximum length for content to leave room for prefix, spaces, link, hashtags
    // Link is usually wrapped by Twitter to 23 chars, but we count the full URL length just to be safe
    // We add `#BigQuery #GoogleCloud` which is 24 characters
    const suffix = `\n\nRead more: ${item.link}\n#BigQuery #GoogleCloud`;
    
    const availableLength = 280 - prefix.length - suffix.length;
    
    let text = item.content_text;
    if (text.length > availableLength) {
      text = text.substring(0, availableLength - 3) + '...';
    }
    
    tweetTextArea.value = prefix + text + suffix;
    
    // Update count/progress UI
    updateCharCount();
    
    // Show Modal
    tweetModal.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Lock background scrolling
    tweetTextArea.focus();
  }

  function closeTweetModal() {
    tweetModal.style.display = 'none';
    document.body.style.overflow = ''; // Restore scrolling
    selectedRelease = null;
  }

  function updateCharCount() {
    const len = tweetTextArea.value.length;
    charCount.textContent = len;
    
    // Color/Warning classes based on length
    const container = document.querySelector('.char-count-box');
    container.classList.remove('warning', 'exceeded');
    
    if (len > 280) {
      container.classList.add('exceeded');
      postTweetBtn.disabled = true;
    } else if (len >= 250) {
      container.classList.add('warning');
      postTweetBtn.disabled = false;
    } else if (len === 0) {
      postTweetBtn.disabled = true;
    } else {
      postTweetBtn.disabled = false;
    }
    
    // Circle progress animation
    const circle = charProgressCircle;
    const radius = 8;
    const circumference = 2 * Math.PI * radius; // 50.26
    
    let percentage = Math.min(len / 280, 1);
    let offset = circumference - (percentage * circumference);
    
    circle.style.strokeDashoffset = offset;
  }

  function handlePostTweet() {
    const text = tweetTextArea.value.strip ? tweetTextArea.value.strip() : tweetTextArea.value.trim();
    if (!text || text.length > 280) return;
    
    // Twitter/X intent URL
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    
    closeTweetModal();
  }

  // --- EVENT LISTENERS ---

  // Refresh feed
  refreshBtn.addEventListener('click', () => {
    fetchReleases(true);
  });
  
  // Retry loading
  retryBtn.addEventListener('click', () => {
    fetchReleases(true);
  });

  // Search input
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase().trim();
    
    if (searchQuery) {
      clearSearchBtn.style.display = 'flex';
    } else {
      clearSearchBtn.style.display = 'none';
    }
    
    renderTimeline();
  });

  // Clear search button
  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    renderTimeline();
    searchInput.focus();
  });

  // Filter pills
  pills.forEach(pill => {
    pill.addEventListener('click', (e) => {
      // Remove active from all
      pills.forEach(p => p.classList.remove('active'));
      
      // Add active to clicked
      e.target.classList.add('active');
      
      activeFilter = e.target.getAttribute('data-type');
      renderTimeline();
    });
  });

  // Reset Filters / Search
  resetFiltersBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    
    // Reset to "All" pill
    pills.forEach(p => p.classList.remove('active'));
    pills[0].classList.add('active');
    activeFilter = 'all';
    
    renderTimeline();
  });

  // Modal Closures
  closeModalBtn.addEventListener('click', closeTweetModal);
  
  tweetModal.addEventListener('click', (e) => {
    if (e.target === tweetModal) {
      closeTweetModal();
    }
  });

  // ESC key to close modal
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && tweetModal.style.display === 'flex') {
      closeTweetModal();
    }
  });

  // Textarea input watcher
  tweetTextArea.addEventListener('input', updateCharCount);

  // Post Tweet Button click
  postTweetBtn.addEventListener('click', handlePostTweet);

  // --- INITIALIZATION ---
  // Fetch releases on initial load
  fetchReleases(false);
});
