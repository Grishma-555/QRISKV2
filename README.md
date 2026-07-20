# QRisk - Premium Multi-Signal QR Code Security Engine

Welcome to the **QRisk** repository! This document serves as the complete, from-scratch setup and developer guide.

QRisk is a client-side Single Page Application (SPA) designed to scan, analyze, and detect security threats hidden within QR codes (such as phishing URLs, typosquatting domains, and malicious payloads). It uses a hybrid threat-scoring engine combining classic heuristics, machine learning inference models running locally in the browser, and reputation lists.

---

## 📋 Table of Contents
1. [Prerequisites & System Requirements](#-prerequisites--system-requirements)
2. [Technology Stack](#-technology-stack)
3. [Project Structure](#-project-structure)
4. [Environment Variables](#-environment-variables)
5. [Installation & Setup](#-installation--setup)
6. [Running the Application](#-running-the-application)
7. [Running Security Audit Tests](#-running-security-audit-tests)
8. [Database Architecture & Persistence](#-database-architecture--persistence)
9. [Machine Learning Model Training](#-machine-learning-model-training)
10. [Troubleshooting & Known Issues](#-troubleshooting--known-issues)
11. [Security & Deployment Considerations](#-security--deployment-considerations)

---

## 🛠️ Prerequisites & System Requirements

To set up and run QRisk successfully, your machine should meet the following requirements:

### Required Software & Tooling
*   **Operating System**: Windows 10/11, macOS (12+), or Linux (Ubuntu 20.04+).
*   **Node.js**: Version `18.x` or `20.x` (LTS versions are recommended).
*   **npm**: Version `9.x` or higher (comes bundled with Node.js) or `yarn` (v1.22+).
*   **Python (Optional)**: Version `3.9` to `3.11` (only required if you intend to re-train or compile the machine learning models in the `model/` folder).
*   **Git**: Version `2.30+` for repository management.

---

## 💻 Technology Stack

### Frontend Core & Build Tools
*   **Framework**: [React](https://react.dev/) (v18.3.1) with [TypeScript](https://www.typescriptlang.org/) (v5.5.3).
*   **Build Pipeline**: [Vite](https://vite.dev/) (v5.4.2) for fast hot-module reloading and bundling.
*   **Styling**: [TailwindCSS](https://tailwindcss.com/) (v3.4.1) & PostCSS for modern, utility-first styling.
*   **Icons**: [Lucide React](https://lucide.dev/) (v0.344.0).

### Core Libraries
*   **QR Scanner Engine**: `qr-scanner` (v1.4.2) for processing camera streams and static uploaded image/PDF QR scans.
*   **PDF Parsing**: `pdfjs-dist` (v4.10.38) for extracting QR codes from document attachments.
*   **HTTP Client**: `axios` (v1.13.5) for link redirection tracing and certificate signals analysis.
*   **Password Cryptography**: `crypto-js` (v4.2.0) using SHA-256 for secure local account creation and validation.
*   **Mathematics Engine**: `ml-matrix` (v6.12.1) for machine learning vectors calculations.

### Mobile App Wrapping
*   **Runtime wrapper**: [Capacitor CLI & Core](https://capacitorjs.com/) (v8.0.1) for bundling the web application into native Android/iOS shells.

### Machine Learning Stack (Browser-side Inference)
*   **Models**: Pre-trained TF-IDF Vectorizers and Logistic Regression classifiers exported from scikit-learn.
*   **Inference Engine**: Re-implemented in native TypeScript ([modelInference.ts](src/utils/modelInference.ts) and [typosquatInference.ts](src/utils/typosquatInference.ts)) to execute lightweight, offline classification on URL tokens.

---

## 📂 Project Structure

```
QRiskSweGithub/
├── package-lock.json               # Root Lockfile
└── QRisk-final-main/               # Main Application Directory
    ├── android/                    # Capacitor Android Studio workspace files
    ├── capacitor.config.ts         # Capacitor build/bundle configurations
    ├── index.html                  # SPA HTML entry point
    ├── postcss.config.js           # PostCSS Tailwind config
    ├── tailwind.config.js          # Tailwind CSS style overrides
    ├── tsconfig.json               # TypeScript configuration base
    ├── vite.config.ts              # Vite server & build configurations
    ├── tests/
    │   └── security/
    │       └── audit_urls.ts       # Threat scoring audit suite
    ├── model/                      # Python ML Model Training scripts
    │   ├── requirements.txt        # Python dependency specifications
    │   ├── train_model.py          # Script to train Phishing URL classifier
    │   ├── train_typosquatting_ml.py # Script to train Typosquatting classifier
    │   ├── dataset.csv             # Training URLs dataset
    │   └── verify_typosquatting.py # Inference validation tests
    └── src/
        ├── main.tsx                # React DOM entry point
        ├── App.tsx                 # Main routing and global state controller
        ├── index.css               # Core Tailwind directives & layout globals
        ├── types/                  # Shared TypeScript interfaces & types
        ├── contexts/
        │   ├── AuthContext.tsx     # Session management, login, signup logic
        │   └── LanguageContext.tsx # English / Nepali dictionary states
        ├── components/
        │   ├── QRScanner.tsx       # QR reader wrapper (camera & upload)
        │   ├── ThreatAnalysis.tsx  # Layout for threat scoring & Reporting modal
        │   ├── ScanHistory.tsx     # Scan log lists, sorting, & exports
        │   ├── SuperAdminPanel.tsx # Superadmin analytics dashboard
        │   └── Auth/               # Login, Sign Up, & Reset Page screens
        ├── data/
        │   ├── model.json          # Compiled coefficients for Phishing ML
        │   └── typosquat_model.json # Compiled coefficients for Typosquatting ML
        └── utils/
            ├── threatAnalysis.ts   # Core Multi-Signal Threat Engine
            ├── modelInference.ts   # Browser Phishing ML execution
            └── typosquatInference.ts # Browser Typosquatting ML execution
```

---

## 🔒 Environment Variables

QRisk relies on **EmailJS** to send dynamic OTP verification emails to registering users. 

To configure email services:
1. Copy `.env.example` in `QRisk-final-main/` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Configure the following environment variables:

| Variable | Description | Where to Get It |
| :--- | :--- | :--- |
| `VITE_EMAILJS_SERVICE_ID` | EmailJS Service Identifier | EmailJS Dashboard -> Email Services tab |
| `VITE_EMAILJS_TEMPLATE_ID`| EmailJS Email Template Identifier | EmailJS Dashboard -> Email Templates tab |
| `VITE_EMAILJS_PUBLIC_KEY` | Public Key for Client SDK Initialization | EmailJS Dashboard -> Account tab |

*Note: If these variables are not configured in `.env`, the registration flow automatically falls back to printing the verification OTP directly to the browser console for developer convenience.*

---

## ⚙️ Installation & Setup

Follow these steps to set up the application from scratch on a new development machine:

### 1. Clone the Repository
Open a terminal and clone the repository:
```bash
git clone https://github.com/Grishma-555/QRISKV2.git
cd QRISKV2/QRisk-final-main
```

### 2. Switch to the Production Branch
Switch to the correct branch containing the reviewed production-ready code:
```bash
git checkout feature/qrisk-production-ready
```

### 3. Install NPM Dependencies
Install all package dependencies configured in `package.json`:
```bash
npm install
```

### 4. Create and Configure Environment Variables
Copy `.env.example` to `.env` and fill in EmailJS keys (if sending verification emails is required for your tests):
```bash
cp .env.example .env
```

---

## 🚀 Running the Application

### Running the Frontend locally (Vite Dev Server)
Start the hot-reloading development server:
```bash
npm run dev
```
The application will start, and the local URL will be printed to the terminal:
```
➜  Local:   http://localhost:5173/
```
Open `http://localhost:5173/` in your web browser.

---

## 🧪 Running Security Audit Tests
To verify that the multi-signal scoring logic, ML probabilities, and TLD checks evaluate inputs accurately, execute the typescript test runner:
```bash
npx tsx tests/security/audit_urls.ts
```

---

## 💾 Database Architecture & Data Persistence

QRisk is a client-side serverless application. It runs its data layer entirely inside the web browser utilizing standard storage web APIs. 

### Data Layer Schema (LocalStorage)
*   `qrisk-users`: Holds the database of all registered users (passwords are stored as secure SHA-256 hashes).
*   `qrisk-reported-qrs`: Stores reports submitted by users (complete with timestamp, reporter email, threat level, risk score, and comments).
*   `qrisk-malicious-database`: The global blacklist blocklist database.
*   `qrisk-whitelist`: Permitted domains bypass scanning.
*   `qrisk-scans`: Complete security logs for audit.

### Seed Data Credentials
On initial page load, the database seeds the following standard accounts automatically. Use these to test roles:

| Account Type | Email | Password | Admin Portal Access? |
| :--- | :--- | :--- | :---: |
| **Super Admin** | `superadmin@qrisk.com` | `superadmin123` | **Yes** (Go to `#/admin-login`) |
| **Admin** | `admin@qrisk.com` | `admin123` | **Yes** (Go to `#/admin-login`) |
| **Standard User**| `user@qrisk.com` | `user123` | No (Go to `#/login`) |

---

## 🧠 Machine Learning Model Training (Optional)

If you wish to re-train the machine learning models or add new samples to the training set:

1. Navigate to the `model/` folder:
   ```bash
   cd model/
   ```
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Update `dataset.csv` or `typosquat_dataset_train.csv` with new samples.
4. Run the training scripts:
   ```bash
   python train_model.py
   python train_typosquatting_ml.py
   ```
5. Copy the generated `model.json` and `typosquat_model.json` outputs to `src/data/` to compile them into the Vite frontend build.

---

## 🛠️ Troubleshooting & Known Issues

### 📷 Camera Access Denied
*   **Reason**: Browser blocks camera feeds on insecure endpoints.
*   **Solution**: Access the dev server via `localhost` (not raw IP address) or deploy on `https` to grant camera permissions.

### 📧 Sign Up Verification Email is Not Arriving
*   **Reason**: EmailJS keys are missing/incorrect in `.env` or you hit free monthly limits.
*   **Solution**: Check your browser developer tools console (press F12) — the system automatically logs the registration code (e.g. `[Dev Mode] Verification OTP: 123456`) directly in the console logs if EmailJS variables are omitted or fail.

---

## 🔒 Security & Deployment Considerations

*   **Vite Env Variables**: Remember that variables prefixed with `VITE_` are compiled into the static client bundles. Never store secret database credentials or private master keys in these files.
*   **Git Ignore**: Ensure that `.env`, `node_modules/`, and build artifacts like `dist/` are specified in your `.gitignore` to prevent leaks.
*   **Pass Hash**: Passwords are encrypted client-side using `CryptoJS.SHA256` before writing to `localStorage`.
