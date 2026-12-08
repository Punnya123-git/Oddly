// Use a fresh key because the upgraded catalog assigns new meanings to the old numeric IDs.
const favoritesStorageKey = "oddlyFavoritesV2";

// Read saved discovery IDs from this browser.
function getFavoriteIds() {
  try {
    const savedIds = JSON.parse(localStorage.getItem(favoritesStorageKey) || "[]");
    return Array.isArray(savedIds) ? savedIds : [];
  } catch (error) {
    console.error("Could not read ODDLY favourites from localStorage.", error);
    return [];
  }
}

function isFavorite(discoveryId) {
  return getFavoriteIds().includes(discoveryId);
}

function saveFavoriteIds(ids) {
  try {
    localStorage.setItem(favoritesStorageKey, JSON.stringify(ids));
    return true;
  } catch (error) {
    console.error("Could not save ODDLY favourites to localStorage.", error);
    return false;
  }
}

function updateFavoriteCount() {
  const count = document.getElementById("favorite-count");
  if (count) {
    count.textContent = getFavoriteIds().length;
  }
}

function renderFavorites() {
  const favoritesGrid = document.getElementById("favorites-grid");
  if (!favoritesGrid) return;

  const savedIds = getFavoriteIds();
  const savedDiscoveries = discoveries.filter(function (discovery) {
    return savedIds.includes(discovery.id);
  });

  if (savedDiscoveries.length === 0) {
    favoritesGrid.innerHTML = '<div class="empty-state"><strong>Your collection is waiting.</strong><p>Save a discovery with the heart button and it will be right here.</p></div>';
  } else {
    favoritesGrid.innerHTML = savedDiscoveries.map(createDiscoveryCard).join("");
  }

  updateFavoriteCount();
}

function toggleFavorite(discoveryId) {
  const savedIds = getFavoriteIds();
  const isSaved = savedIds.includes(discoveryId);
  const updatedIds = isSaved
    ? savedIds.filter(function (id) { return id !== discoveryId; })
    : savedIds.concat(discoveryId);

  if (!saveFavoriteIds(updatedIds)) return;
  refreshDiscoveryViews();
}

document.addEventListener("click", function (event) {
  const favoriteButton = event.target.closest(".favorite-button");
  if (!favoriteButton) return;
  toggleFavorite(Number(favoriteButton.dataset.id));
});

document.addEventListener("DOMContentLoaded", renderFavorites);
