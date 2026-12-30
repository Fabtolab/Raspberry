
/* =========================================
   FAB.TO.LAB KPI MONITORING SYSTEM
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
    if (value === null || value === undefined || value === "") {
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
   API KPI READER
========================================= */

function getApiMetric(data, names) {

    const sources = [
        data.kpis,
        data.metrics,
        data
    ];

    for (const source of sources) {

        if (!source || typeof source !== "object") {
            continue;
        }

        for (const name of names) {

            if (
                source[name] !== undefined &&
                source[name] !== null &&
                source[name] !== ""
            ) {
                return source[name];
            }
        }
    }

    return null;
}

/* =========================================
   KPI 1: NEGATIVES
========================================= */

function calculateNegativeStock(data) {

    const count = getApiMetric(data, [
        "negative_stock_count"
    ]);

    if (count === null) {
        byId("negative-stock-count").textContent = "--";
        return;
    }

    byId("negative-stock-count").textContent =
        formatNumber(count);
}

/* =========================================
   KPI 2: 0's TO BUY
========================================= */

function calculateZeroToBuy(products) {

    if (!Array.isArray(products)) {
        byId("zero-to-buy-count").textContent = "--";
        return;
    }

    const zeroToBuyProducts = products.filter(product => {

        const productId = number(product.product_id);
        const storedQuantity = number(product.stored_quantity);
        const actualStock = number(product.actual_stock);

        return (
            productId !== 478 &&
            storedQuantity !== 0 &&
            storedQuantity !== 10000 &&
            actualStock === 0
        );

    });

    byId("zero-to-buy-count").textContent =
        formatNumber(zeroToBuyProducts.length);

    console.log("0's TO BUY:", zeroToBuyProducts.length);
}

/* =========================================
   KPI 3: TODAY'S USD RATE
========================================= */

function renderUsdRate(data) {

    const rate = getApiMetric(data, [
        "usd_inr_rate"
    ]);

    if (rate === null || number(rate) <= 0) {

        byId("usd-inr-rate").textContent = "--";
        return;
    }

    byId("usd-inr-rate").textContent =
        "₹" + formatDecimal(rate);

    const updatedAt = getApiMetric(data, [
        "usd_inr_updated_at"
    ]);

    if (updatedAt) {
        byId("usd-rate-updated").textContent =
            "Last updated: " + updatedAt;
    } else {
        byId("usd-rate-updated").textContent =
            "USD / INR";
    }

    console.log("USD to INR rate:", rate);
}

/* =========================================
   KPI 4: SUCCESSFUL SALES
========================================= */

function renderSuccessfulSales(data) {

    const value = getApiMetric(data, [
        "successful_sales_percentage",
        "successful_sales",
        "success_rate"
    ]);

    if (value === null) {

        byId("successful-sales").textContent = "--%";
        return;
    }

    byId("successful-sales").textContent =
        formatDecimal(value) + "%";
}

/* =========================================
   UPDATE ALL KPI DATA
========================================= */

function updateDashboard(data) {

    if (!data || !Array.isArray(data.products)) {
        throw new Error("Invalid API response.");
    }

    calculateNegativeStock(data);

    calculateZeroToBuy(data.products);

    renderUsdRate(data);

    renderSuccessfulSales(data);

    console.log("Dashboard updated:", new Date().toLocaleString());
}

/* =========================================
   PANEL ROTATION
   EVERY 5 SECONDS
========================================= */

function initializeRotation() {

    const panels = document.querySelectorAll(".panel");

    if (panels.length === 0) return;

    panels.forEach((panel, index) => {
        panel.classList.toggle("active", index === 0);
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

        if (
            !data.success ||
            !Array.isArray(data.products)
        ) {
            throw new Error("Invalid API response.");
        }

        updateDashboard(data);

    } catch (error) {

        console.error("Dashboard loading error:", error);
    }
}

/* =========================================
   INITIALIZE
========================================= */

function initializeDashboard() {

    loadDashboard();

    initializeRotation();

    if (refreshTimer !== null) {
        clearInterval(refreshTimer);
    }

    refreshTimer = setInterval(
        loadDashboard,
        REFRESH_INTERVAL_MS
    );
}

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeDashboard
    );

} else {

    initializeDashboard();
}
