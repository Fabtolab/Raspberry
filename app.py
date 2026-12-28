
import json
import os
from pathlib import Path

from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

from flask import Flask, render_template, jsonify
from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parent

ENV_FILE = BASE_DIR / ".env"

load_dotenv(dotenv_path=ENV_FILE, override=True)

app = Flask(
    __name__,
    template_folder=str(BASE_DIR / "templates")                                   
)

API_URL = "https://www.fabtolab.com/stock_api/products.php"


# --------------------------------------------------
# LOAD PRODUCTS FROM FAB.TO.LAB API
# --------------------------------------------------

def load_products():

    api_key = os.getenv("FABTOLAB_API_KEY", "").strip()

    if not api_key:
        raise RuntimeError(
            "Fab.to.Lab API key is not configured. "
            "Check the .env file."
        )
    request = Request(
    API_URL,
    headers={
        "X-API-Key": api_key,
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"
    }
)

    try:
        with urlopen(request, timeout=30) as response:

            response_data = response.read().decode("utf-8")

            data = json.loads(response_data)

    except HTTPError as error:

        if error.code == 401:
            raise RuntimeError(
                "API authentication failed. "
                "Check whether the key in .env matches products.php."
            )

        raise

    if not data.get("success"):
        raise RuntimeError(
            "Fab.to.Lab API returned an unsuccessful response."
        )

    return data


# --------------------------------------------------
# DASHBOARD
# --------------------------------------------------

@app.route("/")
def dashboard():

    return render_template("dashboard.html")


# --------------------------------------------------
# PRODUCTS API
# --------------------------------------------------

@app.route("/api/products")
def get_products():

    try:

        data = load_products()

        return jsonify(data)

    except (HTTPError, URLError, RuntimeError, ValueError) as error:

        app.logger.exception(
            "Unable to fetch Fab.to.Lab products"
        )

        return jsonify({
            "success": False,
            "error": str(error)
        }), 502


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.route("/api/health")
def health():

    return jsonify({
        "status": "running"
    })


# --------------------------------------------------
# API KEY DIAGNOSTIC
# --------------------------------------------------

@app.route("/api/check-key")
def check_key():
    api_key = os.getenv("FABTOLAB_API_KEY", "")

    return jsonify({
        "env_file_exists": ENV_FILE.exists(),
        "api_key_found": bool(api_key),
        "api_key_length": len(api_key)
    })

# --------------------------------------------------
# RUN APPLICATION
# --------------------------------------------------

if __name__ == "__main__":

    print("Project folder:", BASE_DIR)

    print("Environment file exists:", ENV_FILE.exists())

    print(
        "API key status:",
        "FOUND" if os.getenv("FABTOLAB_API_KEY") else "MISSING"
    )

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False
    )
