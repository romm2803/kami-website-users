const query = `
query ($type: MediaType, $sort: [MediaSort], $perPage: Int) {
  Page(perPage: $perPage) {
    media(type: $type, sort: $sort) {
      id
      title {
        romaji
      }
      coverImage {
        large
      }
    }
  }
}`;

// Function to fetch data from AniList
async function fetchAniListData(sortType, containerId, titleClass) {
    const animeContainer = document.getElementById(containerId);
    const titleElement = document.querySelector(titleClass);
    
    if (!animeContainer) {
        console.error(`❌ Error: Element with ID '${containerId}' not found.`);
        return;
    }
    
    if (!titleElement) {
        console.error(`❌ Error: Title element with class '${titleClass}' not found.`);
        return;
    }

    // Update the title based on selection
    titleElement.textContent = sortType.includes("TRENDING_DESC") 
        ? "Trending Animes" 
        : "Top 10 Animes of All Time";

    // Show loading indicator
    animeContainer.innerHTML = "<p>Loading...</p>";

    const variables = {
        type: "ANIME",
        sort: sortType,
        perPage: 10
    };

    try {
        const response = await fetch("https://graphql.anilist.co", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query, variables })
        });

        if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);

        const data = await response.json();
        const animes = data?.data?.Page?.media || [];

        if (animes.length === 0) {
            animeContainer.innerHTML = "<p>No anime found.</p>";
        } else {
            displayAnimes(animes, containerId);
        }

    } catch (error) {
        console.error("❌ Error fetching AniList data:", error);
        animeContainer.innerHTML = "<p>Error loading anime. Try again later.</p>";
    }
}

// Function to display fetched anime
function displayAnimes(animes, containerId) {
    const animeContainer = document.getElementById(containerId);
    if (!animeContainer) return;

    animeContainer.innerHTML = animes.map(anime => `
        <div class="anime-item">
            <a href="displaysearch.html?anime=${encodeURIComponent(anime.title.romaji)}">
                <img src="${anime.coverImage?.large || 'default-image.jpg'}" alt="${anime.title?.romaji || 'Unknown Title'}">
                <p>${anime.title?.romaji || "Unknown Title"}</p>
            </a>
        </div>
    `).join("");
}

// Event listener for dropdown change
document.addEventListener("DOMContentLoaded", () => {
    const animeFilter = document.getElementById("anime-filter");
    if (!animeFilter) {
        console.error("❌ Error: Dropdown element not found.");
        return;
    }

    animeFilter.addEventListener("change", () => {
        const selected = animeFilter.value;
        const sortType = selected === "trending" ? ["TRENDING_DESC"] : ["POPULARITY_DESC"];
        fetchAniListData(sortType, "anime-list", ".title-trending-animes");
    });

    // Fetch trending anime on page load
    fetchAniListData(["TRENDING_DESC"], "anime-list", ".title-trending-animes");
});
