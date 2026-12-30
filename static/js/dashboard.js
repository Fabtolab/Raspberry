
/* =========================================
   FAB.TO.LAB KPI MONITORING SYSTEM
   SMOOTH FADE DASHBOARD ROTATION
========================================= */

const REFRESH_INTERVAL_MS = 60000;
const SLIDE_INTERVAL_MS = 5000;

let currentPanel = 0;
let rotationTimer = null;
let refreshTimer = null;


/* =========================================
   HELPERS
========================================= */

function byId(id) {
    return document.getElementById(id);
}

function number(value) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return 0;
    }

    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : 0;
}

function formatNumber(value) {

    return Math.round(number(value)).toLocaleString("en-IN");
}

function formatDecimal(value) {

    return number(value).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}


/* =========================================
   PERCENTAGE CALCULATION
========================================= */

function calculatePercentage(count, totalProducts) {

    if (totalProducts <= 0) {
        return 0;
    }

    return (count / totalProducts) * 100;
}

function formatPercentage(value) {

    return number(value).toFixed(2) + "%";
}


/* =========================================
   API VALIDATION
========================================= */

function validateApiData(data) {

    if (!data || typeof data !== "object") {
        throw new Error("Invalid API response.");
    }

    if (data.success !== true) {
        throw new Error("OpenCart API request failed.");
    }

    if (!Array.isArray(data.products)) {
        throw new Error("Product data is missing.");
    }

    if (!data.kpis || typeof data.kpis !== "object") {
        throw new Error("KPI data is missing.");
    }

    if (
        data.kpis.negative_stock_count === undefined ||
        data.kpis.usd_inr_rate === undefined ||
        data.total_products === undefined
    ) {
        throw new Error("Required KPI values are missing.");
    }

    if (number(data.kpis.usd_inr_rate) <= 0) {
        throw new Error("Invalid USD exchange rate.");
    }
}


/* =========================================
   NEGATIVES
========================================= */

function renderNegativeStock(data) {

    const count = number(data.kpis.negative_stock_count);

    const totalProducts = number(data.total_products);

    const percentage = calculatePercentage(
        count,
        totalProducts
    );

    byId("negative-stock-count").textContent =
        formatNumber(count);

    byId("negative-stock-percentage").textContent =
        "(" + formatPercentage(percentage) + ")";

    console.log("Negative SKUs:", count);

    console.log(
        "Negative percentage:",
        formatPercentage(percentage)
    );
}


/* =========================================
   0's TO BUY
   STORED QUANTITY 0 AND 1000 ONLY
========================================= */

function renderZeroToBuy(data) {

    const products = data.products;

    const totalProducts = number(data.total_products);

    const zeroToBuyProducts = products.filter(product => {

        const storedQuantity = number(product.stored_quantity);

        return (
            storedQuantity === 0 ||
            storedQuantity === 1000
        );

    });

    const count = zeroToBuyProducts.length;

    const percentage = calculatePercentage(
        count,
        totalProducts
    );

    byId("zero-to-buy-count").textContent =
        formatNumber(count);

    byId("zero-to-buy-percentage").textContent =
        "(" + formatPercentage(percentage) + ")";

    console.log("0's TO BUY:", count);

    console.log(
        "0's TO BUY percentage:",
        formatPercentage(percentage)
    );
}


/* =========================================
   TODAY'S USD RATE
========================================= */

function renderUsdRate(data) {

    const rate = number(data.kpis.usd_inr_rate);

    byId("usd-inr-rate").textContent =
        "₹" + formatDecimal(rate);

    console.log("USD to INR rate:", rate);
}


/* =========================================
   UPDATE DASHBOARD
========================================= */

function updateDashboard(data) {

    validateApiData(data);

    renderNegativeStock(data);

    renderZeroToBuy(data);

    renderUsdRate(data);

    console.log("Dashboard updated.");

    console.log(
        "Total active products:",
        data.total_products
    );
}


/* =========================================
   CLEAR VALUES IF API FAILS
========================================= */

function clearDashboard() {

    byId("negative-stock-count").textContent = "--";

    byId("negative-stock-percentage").textContent = "(--%)";

    byId("zero-to-buy-count").textContent = "--";

    byId("zero-to-buy-percentage").textContent = "(--%)";

    byId("usd-inr-rate").textContent = "--";
}


/* =========================================
   SMOOTH FADE PANEL ROTATION
   EVERY 5 SECONDS
========================================= */

function initializeRotation() {

    const panels = document.querySelectorAll(".panel");

    if (panels.length === 0) {
        return;
    }

    panels.forEach((panel, index) => {

        panel.classList.toggle(
            "active",
            index === 0
        );

    });

    currentPanel = 0;

    if (rotationTimer !== null) {
        clearInterval(rotationTimer);
    }

    rotationTimer = setInterval(() => {

        panels[currentPanel].classList.remove("active");

        currentPanel++;

        if (currentPanel >= panels.length) {
            currentPanel = 0;
        }

        panels[currentPanel].classList.add("active");

    }, SLIDE_INTERVAL_MS);
}


/* =========================================
   FETCH DATA FROM FLASK API
========================================= */

async function loadDashboard() {

    try {

        const response = await fetch(
            "/api/products?_=" + Date.now(),
            {
                method: "GET",
                cache: "no-store",

                headers: {
                    "Accept": "application/json",
                    "Cache-Control": "no-cache",
                    "Pragma": "no-cache"
                }
            }
        );

        if (!response.ok) {

            throw new Error(
                "Flask API returned HTTP " + response.status
            );

        }

        const data = await response.json();

        updateDashboard(data);

    } catch (error) {

        console.error(
            "Dashboard loading error:",
            error
        );

        clearDashboard();
    }
}


/* =========================================
   INITIALIZE DASHBOARD
========================================= */

function initializeDashboard() {

    initializeRotation();

    loadDashboard();

    if (refreshTimer !== null) {
        clearInterval(refreshTimer);
    }

    refreshTimer = setInterval(
        loadDashboard,
        REFRESH_INTERVAL_MS
    );
}


/* =========================================
   DOM READY
========================================= */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeDashboard
    );

} else {

    initializeDashboard();

}
