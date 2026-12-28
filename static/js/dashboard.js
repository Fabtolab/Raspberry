
let products = [];
let currentIndex = 0;

const ROTATION_SECONDS = 15;
let secondsRemaining = ROTATION_SECONDS;


async function loadProducts() {

    try {

        const response = await fetch("/api/products");

        if (!response.ok) {
            throw new Error("Unable to fetch products");
        }

        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || "API returned an error");
        }

        products = data.products || [];
        currentIndex = 0;

        if (products.length > 0) {

            showProduct();

            document.getElementById("lastUpdated").textContent =
                "Last updated: " + new Date().toLocaleString();

        } else {

            document.getElementById("productName").textContent =
                "No products available";

        }

    } catch (error) {

        console.error("Product loading error:", error);

        document.getElementById("productName").textContent =
            "Unable to load products";

        document.getElementById("lastUpdated").textContent =
            "Error loading product data";

    }
}


function showProduct() {

    if (!products.length) return;

    const product = products[currentIndex];

    document.getElementById("productName").textContent =
        product.name || "-";

    document.getElementById("model").textContent =
        product.model || "-";

    document.getElementById("sku").textContent =
        product.sku || "-";


    // Display actual pending requirement, not encoded quantity
    document.getElementById("quantity").textContent =
        Number(product.required_quantity || 0);


    document.getElementById("sales").textContent =
        Number(product.units_sold || 0).toLocaleString();

    document.getElementById("orders").textContent =
        Number(product.order_count || 0).toLocaleString();


    document.getElementById("stockStatus").textContent =
        product.stock_status || "PENDING REQUIREMENT";


    document.getElementById("priority").textContent =
        currentIndex < 3 ? "URGENT" :
        currentIndex < 7 ? "HIGH PRIORITY" :
        "NORMAL";


    document.getElementById("position").textContent =
        `PRODUCT ${currentIndex + 1} OF ${products.length}`;


    secondsRemaining = ROTATION_SECONDS;

    document.getElementById("countdown").textContent =
        `Next product in ${secondsRemaining} seconds`;

}


function rotateProducts() {

    if (!products.length) return;

    secondsRemaining--;

    if (secondsRemaining <= 0) {

        currentIndex = (currentIndex + 1) % products.length;

        showProduct();

    } else {

        document.getElementById("countdown").textContent =
            `Next product in ${secondsRemaining} seconds`;

    }

}


// Rotate products every 15 seconds
setInterval(rotateProducts, 1000);


// Load live products when dashboard opens
loadProducts();
