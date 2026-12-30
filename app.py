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
    template_folder=str(BASE_DIR / "templates"),
    static_folder=str(BASE_DIR / "static")
)

app.config["TEMPLATES_AUTO_RELOAD"] = True
app.jinja_env.auto_reload = True

API_URL = "https://www.fabtolab.com/stock_api/products.php"


def load_products():

    api_key = os.getenv("FABTOLAB_API_KEY", "").strip()

    if not api_key:
        raise RuntimeError(
            "API key missing. Check the FABTOLAB_API_KEY entry in .env."
        )

    request = Request(
        API_URL,
        headers={
            "X-API-Key": api_key,
            "Accept": "application/json",
            "User-Agent": "FabtoLab-Inventory-Dashboard/1.0"
        }
    )

    try:

        with urlopen(request, timeout=60) as response:

            response_text = response.read().decode("utf-8")

            try:
                data = json.loads(response_text)

            except json.JSONDecodeError as error:
                raise RuntimeError(
                    "OpenCart API returned invalid JSON."
                ) from error

    except HTTPError as error:

        if error.code in (401, 403):
            raise RuntimeError(
                f"API authentication failed ({error.code}). "
                "Check that the new PHP key and .env key match."
            )

        raise RuntimeError(
            f"OpenCart API HTTP error: {error.code}"
        ) from error

    except URLError as error:

        raise RuntimeError(
            f"Could not connect to OpenCart API: {error.reason}"
        ) from error

    if not isinstance(data, dict):
        raise RuntimeError("Unexpected API response format.")

    if not data.get("success"):
        raise RuntimeError(
            data.get("error", "OpenCart API returned an unsuccessful response.")
        )

    if not isinstance(data.get("products"), list):
        raise RuntimeError(
            "API response does not contain a valid products list."
        )

    return data


@app.route("/")
def dashboard():
    return render_template("dashboard.html")


@app.route("/api/products")
def get_products():

    try:

        data = load_products()

        return jsonify(data)

    except (RuntimeError, HTTPError, URLError, ValueError) as error:

        app.logger.exception(
            "Unable to fetch live Fab.to.Lab OpenCart data"
        )

        return jsonify({
            "success": False,
            "error": str(error)
        }), 502


@app.route("/api/health")
def health():

    return jsonify({
        "status": "running",
        "application": "Fab.to.Lab Inventory Dashboard"
    })


@app.route("/api/check-key")
def check_key():

    api_key = os.getenv("FABTOLAB_API_KEY", "").strip()

    return jsonify({
        "env_file_exists": ENV_FILE.exists(),
        "api_key_found": bool(api_key),
        "api_key_length": len(api_key)
    })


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
