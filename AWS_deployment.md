# MediScan AI — AWS Console Deployment Guide

> **Who is this for?** Someone opening the AWS Console for the first time.
> Every click and every field value is spelled out exactly.

---

## What You Will Build

```
User Browser (Flask App)
    │  uploads PDF/Image
    ▼
Amazon S3 (uploads bucket)  ──triggers──▶  AWS Lambda
                                               │
                                    ┌──────────┼────────────┐
                                    ▼          ▼            ▼
                          Amazon Bedrock  DynamoDB      Amazon SES
                          (Claude 3.5     (Results      (Patient
                           Native AI)      + Audit)      Email)
                                    │          │
                                    └──────────┼────────────┘
                                               ▼
                                         Amazon SNS
                                    (Red Alerts via Email)
```

---

## Before You Start — Checklist

- [ ] You have an AWS account (free tier is fine to start)
- [ ] You have enabled **Claude 3.5 Haiku** or **Claude 3.5 Sonnet** access in Amazon Bedrock
- [ ] You own or can verify an email address in SES
- [ ] You have the files: `lambda_function.py`, `reference_ranges.json`

---

## STEP 1 — Log In to AWS Console

1. Go to **https://console.aws.amazon.com**
2. In the top-right corner, check the **region selector**.
   - Recommended: **us-east-1 (US East — N. Virginia)**
   - **Use the same region for ALL steps below.**

---

## STEP 2 — Create S3 Buckets

Create **two** buckets. Replace `YOURNAME` with your own unique name (e.g., `mediscan-uploads-pramodh02`).

1. **`mediscan-uploads-YOURNAME`**: Stores patient reports.
2. **`mediscan-config-YOURNAME`**: Stores `reference_ranges.json`.

**Upload Config:**
1. Open your `mediscan-config-YOURNAME` bucket.
2. Click **Upload** and add your `reference_ranges.json` file.

---

## STEP 3 — Create DynamoDB Tables

1. **`MediScanResults`**:
   - **Partition key:** `id` (String)
   - **TTL:** Enable TTL on attribute `expires_at` (Additional settings tab).
2. **`MediScanAuditLog`**:
   - **Partition key:** `report_id` (String)

---

## STEP 4 — Set Up Amazon SES (Email)

1. Go to **SES** → **Verified identities**.
2. Click **Create identity** → **Email address**.
3. Enter your email (e.g., `yourname@gmail.com`).
4. **Important:** Check your inbox and click the AWS verification link.
5. In "Sandbox" mode, you must verify **both** the sender and the recipient email.

---

## STEP 5 — Set Up Amazon SNS (Red Alerts)

1. Go to **SNS** → **Topics** → **Create topic**.
2. **Type:** Standard. **Name:** `MediScanRedAlert`.
3. **Copy the ARN** (e.g., `arn:aws:sns:us-east-1:123456789:MediScanRedAlert`).
4. Go to **Subscriptions** → **Create subscription**.
5. **Protocol:** Email. **Endpoint:** Your email.
6. **Confirm the subscription** by clicking the link in your email!

---

## STEP 6 — Create the IAM Role for Lambda

1. Go to **IAM** → **Roles** → **Create role**.
2. **Trusted entity:** AWS Service. **Use case:** Lambda.
3. Attach these policies:
   - `AmazonS3FullAccess`
   - `AmazonDynamoDBFullAccess`
   - `AmazonSESFullAccess`
   - `AmazonSNSFullAccess`
   - `AmazonBedrockFullAccess`
   - `CloudWatchFullAccess`
   - `AWSLambdaBasicExecutionRole`
4. **Role name:** `MediScanLambdaRole`.

---

## STEP 7 — Create & Configure Lambda

1. Go to **Lambda** → **Create function**.
2. **Name:** `MediScanProcessor`. **Runtime:** Python 3.12.
3. **Existing role:** `MediScanLambdaRole`.
4. **Code:** Zip your `lambda_function.py` and upload it.
5. **General Configuration:**
   - **Timeout:** 5 minutes.
   - **Memory:** 512 MB.
6. **Environment Variables:**

| Key | Value |
|-----|-------|
| `RESULTS_TABLE` | `MediScanResults` |
| `AUDIT_TABLE` | `MediScanAuditLog` |
| `SES_SENDER` | Your verified SES email |
| `SNS_TOPIC_ARN` | Your SNS ARN from Step 5 |
| `CONFIG_BUCKET` | `mediscan-config-pramodh92s` |
| `BEDROCK_MODEL_ID` | `us.anthropic.claude-3-5-haiku-20241022-v1:0` |

---

## STEP 8 — Add S3 Trigger

1. In your Lambda page, click **Add trigger**.
2. Select **S3**.
3. **Bucket:** your uploads bucket.
4. **Event type:** PUT.
5. **Prefix:** `uploads/`.

---

## architecture Summary (Final)

| Service | Technology | Role |
|---------|------------|------|
| **S3** | Event Driven | Triggers analysis on file upload |
| **Lambda** | Python 3.12 | Pipelines data; uses 4000 tokens for long reports |
| **Bedrock** | Claude 3.5 | Multimodal AI reads and interprets reports |
| **DynamoDB** | NoSQL | Stores results with 90-day auto-delete |
| **SES** | SMTP/API | Sends professional clinical summaries |
| **SNS** | Push Notification | Alerts staff of "Red" triage scores |

## Estimated Monthly Costs (1000 reports)
With Bedrock Native processing, costs are extremely low:
- **S3/Lambda/DynamoDB/SES/SNS**: Mostly covered by Free Tier (~$0.02).
- **Bedrock (Claude 3.5 Haiku)**: ~$1.20.
- **Total**: **~$1.22 per month**.

---
*MediScan AI — AWS Console Deployment Guide v1.2*
format (`json`).

Then run the AWS-integrated Flask app:
```powershell
python aws_app.py
```
Open **http://localhost:5001** in your browser and try uploading a report.

---

*MediScan AI — AWS Console Deployment Guide v1.0*
