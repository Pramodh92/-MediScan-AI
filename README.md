# 🏥 MediScan-AI

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![AWS](https://img.shields.io/badge/AWS-232F3E?style=flat&logo=amazon-aws&logoColor=white)](https://aws.amazon.com/)
[![Python](https://img.shields.io/badge/Python-3.9+-3776AB?style=flat&logo=python&logoColor=white)](https://www.python.org/)

**MediScan-AI** is a cloud-native, AI-driven platform designed to simplify medical report analysis. By leveraging AWS's serverless ecosystem and state-of-the-art Large Language Models (LLMs), MediScan-AI extracts, summarizes, and triages clinical data from uploaded medical reports (PDFs, Images) into actionable, patient-friendly insights.

---

## ✨ Key Features

- **🚀 Serverless Processing**: Fully automated pipeline using **AWS Lambda**, **S3**, and **DynamoDB**.
- **🧠 Multi-Modal AI**: Extracts text using **AWS Textract** and analyzes clinical context using **AWS Bedrock** (Claude 3 / Llama 3).
- **📋 Intelligent Summarization**: Converts complex jargon into clear, structured summaries including:
  - Key Findings
  - Clinical Indications
  - Suggested Next Steps
- **🌡️ Symptom Triage**: Provides preliminary triage based on report findings to assist patients and providers.
- **🎨 Premium UI**: A modern, clinical teal-themed dashboard built with **Flask** and custom **Vanilla CSS**.
- **🔒 Secure Storage**: HIPAA-compliant storage architecture using encrypted S3 buckets and DynamoDB.

---

## 🏗️ Architecture

```mermaid
graph TD
    A[User] -->|Upload Report| B[Flask UI / EC2]
    B -->|Store File| C[AWS S3]
    C -->|Trigger Event| D[AWS Lambda]
    D -->|Extract Text| E[AWS Textract]
    D -->|Summarize| F[AWS Bedrock / LLM]
    F -->|Result| G[AWS DynamoDB]
    B -->|Poll Result| G
    G -->|Display| B
```

---

## 🛠️ Tech Stack

- **Frontend**: Flask (Python), Vanilla CSS, JavaScript.
- **Backend**: Python 3.9+, Boto3.
- **Cloud Infrastructure**: 
  - **S3**: Storage for medical documents.
  - **Lambda**: Event-driven processing.
  - **DynamoDB**: Scalable result storage.
  - **Bedrock / Textract**: AI and OCR services.
- **Deployment**: AWS Elastic Beanstalk / EC2.

---

## 🚀 Getting Started

### Prerequisites

- Python 3.9+
- AWS Account with Bedrock & Textract access.
- [AWS CLI](https://aws.amazon.com/cli/) configured with appropriate IAM permissions.

### Local Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Pramodh92/MediScan-AI.git
   cd MediScan-AI
   ```

2. **Set up virtual environment:**
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure Environment Variables:**
   Create a `.env` file in the root directory:
   ```env
   AWS_REGION=us-east-1
   UPLOAD_BUCKET=your-mediscan-uploads-bucket
   RESULTS_TABLE=MediScanResults
   FLASK_SECRET_KEY=your-secret-key
   ```

5. **Run the application:**
   ```bash
   python aws_app.py
   ```

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

## 🤝 Contact

**Pramodh** - [GitHub](https://github.com/Pramodh92)

Project Link: [https://github.com/Pramodh92/MediScan-AI](https://github.com/Pramodh92/MediScan-AI)
