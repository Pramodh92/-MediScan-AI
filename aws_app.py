# ── MediScan AI — AWS-Integrated Flask Application ──────────────────────────
#
# This is the web frontend that runs on your server / EC2 / Elastic Beanstalk.
# Instead of processing reports locally, it:
#   1. Uploads the file to S3  (triggers Lambda automatically)
#   2. Polls DynamoDB for the result (Lambda writes it there)
#   3. Serves the result page from DynamoDB data
#
# Run locally with: python aws_app.py
# Requires: AWS credentials configured (aws configure OR env vars below)
# ────────────────────────────────────────────────────────────────────────────

from flask import (Flask, render_template, request, redirect,
                   url_for, session, jsonify)
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
import boto3
from boto3.dynamodb.conditions import Key
import uuid, os, json, functools, time
from datetime import datetime, timedelta
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "dev-secret-change-me")
app.config["MAX_CONTENT_LENGTH"] = int(os.environ.get("MAX_CONTENT_LENGTH", 16777216))

# ── AWS Config ────────────────────────────────────────────────────────────────
AWS_REGION      = os.environ.get("AWS_REGION",        "us-east-1")
UPLOAD_BUCKET   = os.environ.get("UPLOAD_BUCKET",     "mediscan-uploads-yourname")
RESULTS_TABLE   = os.environ.get("RESULTS_TABLE",     "MediScanResults")
ALLOWED_EXT     = {".pdf", ".jpg", ".jpeg", ".png"}

# Local user store (same as app.py — swap for DynamoDB users table in production)
DATA_USERS = "data/users.json"
os.makedirs("data", exist_ok=True)

# ── AWS Clients ───────────────────────────────────────────────────────────────
s3       = boto3.client("s3",        region_name=AWS_REGION)
dynamodb = boto3.resource("dynamodb", region_name=AWS_REGION)

# ── Auth Decorator ────────────────────────────────────────────────────────────
def login_required(f):
    @functools.wraps(f)
    def decorated(*args, **kwargs):
        if "user_id" not in session:
            return redirect(url_for("login"))
        return f(*args, **kwargs)
    return decorated

# ── User Helpers ──────────────────────────────────────────────────────────────
def load_users():
    if not os.path.exists(DATA_USERS):
        return []
    with open(DATA_USERS, "r", encoding="utf-8") as fh:
        return json.load(fh)

def save_users(users):
    with open(DATA_USERS, "w", encoding="utf-8") as fh:
        json.dump(users, fh, indent=2, ensure_ascii=False)

def _get_initials():
    name  = session.get("user_name", "U")
    parts = name.split()
    return (parts[0][0] + (parts[1][0] if len(parts) > 1 else "")).upper()

# ── Routes: Auth ──────────────────────────────────────────────────────────────
@app.route("/login", methods=["GET", "POST"])
def login():
    if "user_id" in session:
        return redirect(url_for("index"))
    if request.method == "POST":
        email    = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        users    = load_users()
        user     = next((u for u in users if u["email"] == email), None)
        if user and check_password_hash(user["password_hash"], password):
            session["user_id"]   = user["id"]
            session["user_name"] = user["full_name"]
            session["user_email"] = user["email"]
            return redirect(url_for("index"))
        return render_template("login.html", error="Incorrect email or password.")
    return render_template("login.html")


@app.route("/signup", methods=["GET", "POST"])
def signup():
    if "user_id" in session:
        return redirect(url_for("index"))
    if request.method == "POST":
        full_name = request.form.get("full_name", "").strip()
        email     = request.form.get("email", "").strip().lower()
        password  = request.form.get("password", "")
        users     = load_users()
        if any(u["email"] == email for u in users):
            return render_template("signup.html", error="Email already registered.")
        new_user = {
            "id":            str(uuid.uuid4()),
            "full_name":     full_name,
            "email":         email,
            "password_hash": generate_password_hash(password),
            "created_at":    datetime.utcnow().isoformat() + "Z",
        }
        users.append(new_user)
        save_users(users)
        session["user_id"]    = new_user["id"]
        session["user_name"]  = new_user["full_name"]
        session["user_email"] = new_user["email"]
        return redirect(url_for("index"))
    return render_template("signup.html")


@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("login"))

# ── Routes: Core ──────────────────────────────────────────────────────────────
@app.route("/")
def index():
    logged_in = "user_id" in session
    initials  = _get_initials() if logged_in else ""
    return render_template("index.html", logged_in=logged_in, initials=initials)


@app.route("/upload", methods=["POST"])
@login_required
def upload():
    """
    Accepts a file from the browser, uploads it to S3.
    S3 PutObject event automatically triggers the Lambda function.
    Returns a pending result_id that the client polls.
    """
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400
    file = request.files["file"]
    if not file.filename:
        return jsonify({"error": "No file selected"}), 400

    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXT:
        return jsonify({"error": "Invalid file type. Only PDF, JPG, JPEG, PNG accepted."}), 400

    # ── Build S3 key: uploads/{user_email}/{uuid}_{filename} ─────────────────
    # Lambda extracts the email from position [1] of this key format.
    user_email = session.get("user_email", session.get("user_id", "unknown"))
    safe_name  = secure_filename(file.filename)
    unique_id  = str(uuid.uuid4())[:8]
    s3_key     = f"uploads/{user_email}/{unique_id}_{safe_name}"

    try:
        s3.upload_fileobj(
            file,
            UPLOAD_BUCKET,
            s3_key,
            ExtraArgs={"ContentType": _get_content_type(ext)}
        )
    except Exception as exc:
        return jsonify({"error": f"S3 upload failed: {str(exc)}"}), 500

    # Return the s3_key as a pending ID — Lambda will write the result to DynamoDB
    # The client will poll /api/poll/{encoded_key} until the result appears
    import base64
    pending_id = base64.urlsafe_b64encode(s3_key.encode()).decode()
    return jsonify({"pending_id": pending_id, "s3_key": s3_key})


@app.route("/api/poll/<pending_id>")
@login_required
def poll_result(pending_id):
    """
    Poll DynamoDB for a result matching the given s3_key.
    Lambda writes the result after processing — this may take 5-30 seconds.
    Returns {"status": "pending"} until ready, then {"status": "ready", "result_id": "..."}
    """
    import base64
    try:
        s3_key = base64.urlsafe_b64decode(pending_id.encode()).decode()
    except Exception:
        return jsonify({"status": "error", "message": "Invalid poll ID"}), 400

    # Scan DynamoDB for a record with this s3_key
    # In production, add a GSI on s3_key for efficiency
    table = dynamodb.Table(RESULTS_TABLE)
    try:
        response = table.scan(
            FilterExpression=boto3.dynamodb.conditions.Attr("s3_key").eq(s3_key)
        )
        items = response.get("Items", [])
        if items:
            return jsonify({"status": "ready", "result_id": items[0]["id"]})
    except Exception as exc:
        print(f"[Poll] DynamoDB scan error: {exc}")

    return jsonify({"status": "pending"})


@app.route("/result/<result_id>")
@login_required
def result(result_id):
    """Fetch a completed report from DynamoDB and render it."""
    table = dynamodb.Table(RESULTS_TABLE)
    try:
        response = table.get_item(Key={"id": result_id})
        report   = response.get("Item")
    except Exception as exc:
        print(f"[Result] DynamoDB error: {exc}")
        report = None

    if not report:
        return redirect(url_for("index"))

    initials = _get_initials()
    return render_template("result.html", report=report, initials=initials)


@app.route("/api/result/<result_id>")
@login_required
def api_result(result_id):
    """JSON endpoint to fetch a completed report from DynamoDB."""
    table = dynamodb.Table(RESULTS_TABLE)
    try:
        response = table.get_item(Key={"id": result_id})
        report   = response.get("Item")
        return jsonify(report) if report else jsonify({"status": "pending"})
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


@app.route("/history")
@login_required
def history():
    """
    Show all reports for the logged-in user.
    Scans DynamoDB filtering by user email embedded in s3_key.
    """
    user_email = session.get("user_email", "")
    table      = dynamodb.Table(RESULTS_TABLE)
    reports    = []

    try:
        # Scan for all items whose s3_key contains this user's email
        response = table.scan(
            FilterExpression=boto3.dynamodb.conditions.Attr("s3_key").contains(user_email)
        )
        reports = response.get("Items", [])
        # Handle DynamoDB pagination
        while "LastEvaluatedKey" in response:
            response = table.scan(
                FilterExpression=boto3.dynamodb.conditions.Attr("s3_key").contains(user_email),
                ExclusiveStartKey=response["LastEvaluatedKey"]
            )
            reports.extend(response.get("Items", []))
    except Exception as exc:
        print(f"[History] DynamoDB error: {exc}")

    reports.sort(key=lambda r: r.get("created_at", ""), reverse=True)
    initials = _get_initials()
    return render_template("history.html", reports=reports, initials=initials)


@app.route("/delete/<result_id>", methods=["POST"])
@login_required
def delete(result_id):
    """Remove a report from DynamoDB and delete the corresponding S3 object."""
    table = dynamodb.Table(RESULTS_TABLE)
    try:
        response = table.get_item(Key={"id": result_id})
        report   = response.get("Item")
        if report:
            # Delete from S3
            s3_key = report.get("s3_key", "")
            if s3_key:
                try:
                    s3.delete_object(Bucket=UPLOAD_BUCKET, Key=s3_key)
                except Exception as exc:
                    print(f"[Delete] S3 delete failed: {exc}")
            # Delete from DynamoDB
            table.delete_item(Key={"id": result_id})
    except Exception as exc:
        print(f"[Delete] Error: {exc}")

    return redirect(url_for("history"))

# ── Helper ────────────────────────────────────────────────────────────────────
def _get_content_type(ext: str) -> str:
    return {
        ".pdf":  "application/pdf",
        ".jpg":  "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png":  "image/png",
    }.get(ext, "application/octet-stream")


if __name__ == "__main__":
    print("=" * 60)
    print("  MediScan AI — AWS Mode")
    print(f"  Uploads bucket : {UPLOAD_BUCKET}")
    print(f"  Results table  : {RESULTS_TABLE}")
    print(f"  Region         : {AWS_REGION}")
    print("=" * 60)
    app.run(debug=True, port=5001)
