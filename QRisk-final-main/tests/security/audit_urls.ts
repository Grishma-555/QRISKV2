import { predictMaliciousProbability } from '../../src/utils/modelInference';
import { quickScan, deepScan } from '../../src/utils/threatAnalysis';

async function runAudit() {
    const testCases = [
        {
            name: "Homoglyph Attack",
            input: "https://googIe.com", // Capital 'I' instead of 'l'
            expected: "Dangerous/Warning"
        },
        {
            name: "Typo-squatting",
            input: "https://amaz0n.com",
            expected: "Dangerous/Warning"
        },
        {
            name: "URL Encoding",
            input: "https://paypal.com/%70%61%79%70%61%6c",
            expected: "Dangerous/Warning"
        },
        {
            name: "Multiple Dots & Slashes",
            input: "https://example..com//login",
            expected: "Dangerous/Warning"
        },
        {
            name: "Suspicious Keyword in Subdomain",
            input: "https://secure-login.verify-account.com",
            expected: "Dangerous/Warning"
        },
        {
            name: "Unusual TLD",
            input: "https://bank-update.xyz",
            expected: "Dangerous/Warning"
        },
        {
            name: "Snapchat (False Positive Check)",
            input: "https://www.snapchat.com/add/username?src=QR_CODE",
            expected: "Safe"
        },
        {
            name: "Google (Baseline Safe)",
            input: "https://www.google.com",
            expected: "Safe"
        }
    ];

    console.log("# QRisk URL Audit Report\n");
    console.log("| Test Case | Input | ML Prob | Level | Expected | Status |");
    console.log("|-----------|-------|---------|-------|----------|--------|");

    for (const test of testCases) {
        const prob = predictMaliciousProbability(test.input);
        const analysis = await deepScan(test.input);

        const status = (analysis.level === test.expected.toLowerCase() || test.expected.includes(analysis.level.toUpperCase())) ? "✅" : "❌";

        console.log(`| ${test.name} | \`${test.input}\` | ${(prob * 100).toFixed(1)}% | ${analysis.level.toUpperCase()} | ${test.expected} | ${status} |`);
    }
}

runAudit().catch(console.error);
