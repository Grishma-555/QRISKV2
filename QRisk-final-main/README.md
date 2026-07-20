# QRisk - Premium Multi-Signal QR Code Security Engine

QRisk is a client-side web application designed to scan, analyze, and detect security threats hidden inside QR codes. It uses a multi-signal threat evaluation engine (combining heuristics and machine learning) to score the threat level of URLs and plain-text payloads.

---

## 🚀 Key Features

* **Advanced Multi-Signal Scan Engine**: Evaluates QR contents using domain age, Shannon entropy, redirection depth, insecure protocol signal, known typosquatting datasets, and phishing keyword heuristics.
* **On-device AI Classifiers**: Leverages browser-side ML models to predict malicious phishing probability and typosquatting alerts.
* **Global Reporting System**: Allows all users (authenticated & guests) to submit reports on scanned QR codes directly to administrators.
* **Superadmin Control Console**: Dedicated management dashboard for user administration (promoting/demoting roles, blocking/unblocking accounts), whitelisting domains, blacklisting URLs, reviewing audit logs, and inspecting user report details.
* **Dual-Language Interface**: Supports English and Nepali languages.

---

## 🛠️ Prerequisites

To run this project locally, ensure you have the following installed:
1. **Node.js**: Version `18.x` or higher is recommended.
2. **Package Manager**: `npm` (comes bundled with Node.js) or `yarn`.

---

## 📥 Getting Started

Follow these steps to set up and run the application on your local machine:

### 1. Clone the Repository
```bash
git clone <repository-url>
cd QRiskSweGithub/QRisk-final-main
```

### 2. Install Dependencies
Run the package installation command to pull in all required modules:
```bash
npm install
```

### 3. Environment Configuration
The application supports email verification notifications via **EmailJS**. 
1. Create a `.env` file in the root of the `QRisk-final-main` directory:
   ```bash
   cp .env.example .env
   ```
2. Open the `.env` file and replace the placeholder keys with your actual EmailJS credentials:
   ```env
   VITE_EMAILJS_SERVICE_ID=your_service_id
   VITE_EMAILJS_TEMPLATE_ID=your_template_id
   VITE_EMAILJS_PUBLIC_KEY=your_public_key
   ```
*Note: If these variables are not configured, signup emails will fallback to logging verification OTPs to the browser console for easy development.*

### 4. Running the Development Server
Launch the local development server:
```bash
npm run dev
```
Once started, the application will be hosted at `http://localhost:5173/`.

### 5. Running Security Audit Tests
To run the automated URL classification audit suite and verify the threat engine:
```bash
npx tsx tests/security/audit_urls.ts
```

---

## 🔐 Default Database Credentials

Upon first load, the local database seeds the following mock accounts for testing:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Super Admin** | `superadmin@qrisk.com` | `superadmin123` |
| **Admin** | `admin@qrisk.com` | `admin123` |
| **Standard User** | `user@qrisk.com` | `user123` |

* **Admin Portal URL**: Navigate to `#/admin-login` to access the dedicated administration console login.
* **Main Scan URL**: Access `#/login` (or guest access) to run scans.

---

## 💾 Data Persistence Layer
The application runs as a fully client-side architecture and persists its database stores dynamically inside the browser's persistent **`localStorage`** and **`sessionStorage`** caches. Clearing your browser storage will reset the seeded accounts, whitelist, blacklist, and scan logs back to defaults.
