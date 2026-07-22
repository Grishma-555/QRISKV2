export const translations = {
  en: {
    // App Title and Header
    appTitle: 'QRisk - AI-Powered QR Code Threat Detection',
    appSubtitle: 'AI-Powered QR Threat Detection',

    // Language Selection
    selectLanguage: 'Select Language',
    english: 'English',
    nepali: 'नेपाली',
    continue: 'Continue',

    // Navigation
    scanner: 'Scanner',
    history: 'History',
    settings: 'Settings',

    // Scanner Tab
    cameraScan: 'Camera Scan',
    uploadImage: 'Upload Image',
    todaysScans: "Today's Scans",
    total: 'Total',
    safe: 'Safe',
    threats: 'Threats',
    readyToScan: 'Ready to Scan',
    readyToScanDesc: 'Use the scanner to analyze QR codes for potential threats',
    recentScans: 'Recent Scans',

    // QR Scanner
    liveQRScanner: 'Live QR Scanner',
    scannerDesc: 'Point your camera at a QR code to analyze it for threats',
    cameraReady: 'Camera ready',
    startScanning: 'Start Scanning',
    stopScanning: 'Stop Scanning',
    cameraUnavailable: 'Camera Unavailable',
    scanning: 'Scanning...',
    uploadQRImage: 'Upload QR Code Image',
    uploadDesc: 'Select an image file containing a QR code to analyze',
    selectImage: 'Select Image',
    noQRFound: 'No QR code found in the image. Please try another image.',
    cameraPermissionError: 'Failed to access camera. Please check permissions.',
    fileTooLarge: 'File size exceeds allowed limit (5MB for images, 10MB for PDFs).',
    invalidFileType: 'Unsupported or unsafe file type. Please upload valid PNG, JPEG, or PDF.',
    securityViolation: 'Security violation detected. File upload rejected.',

    // Threat Analysis
    safeContent: 'Safe Content',
    potentiallySuspicious: 'Potentially Suspicious',
    dangerousContent: 'Dangerous Content',
    analysisComplete: 'Analysis complete',
    threatScore: 'Threat Score',
    scannedContent: 'Scanned Content',
    secureConnection: 'Secure connection',
    insecureConnection: 'Insecure connection',
    urlAnalysis: 'URL Analysis',
    domain: 'Domain',
    length: 'Length',
    chars: 'chars',
    https: 'HTTPS',
    ipAddress: 'IP Address',
    subdomains: 'Subdomains',
    shortened: 'Shortened',
    yes: 'Yes',
    no: 'No',
    analysisDetails: 'Analysis Details',
    recommendation: 'Recommendation',
    visitSite: 'Visit Site',
    blocked: 'Blocked',
    copyURL: 'Copy URL',

    // Threat Levels
    SAFE: 'SAFE',
    WARNING: 'WARNING',
    DANGEROUS: 'DANGEROUS',

    // History
    scanHistory: 'Scan History',
    totalScans: 'total scans',
    export: 'Export',
    clear: 'Clear',
    searchScans: 'Search scans...',
    allThreats: 'All Threats',
    newestFirst: 'Newest First',
    oldestFirst: 'Oldest First',
    highestThreat: 'Highest Threat',
    noResultsFound: 'No Results Found',
    adjustCriteria: 'Try adjusting your search or filter criteria',
    noScansYet: 'No scans have been performed yet',
    score: 'Score',
    findings: 'findings',
    clearHistoryConfirm: 'Are you sure you want to clear all scan history?',

    // Settings
    settingsTitle: 'Settings',

    autoBlockDangerous: 'Auto-block dangerous URLs',
    saveHistoryLocally: 'Save scan history locally',
    showDetailedExplanations: 'Show detailed threat explanations',
    language: 'Language',

    // Recommendations
    safeUrlRecommendation: 'This URL appears to be safe, but always verify the source before entering personal information.',
    safeContentRecommendation: 'This content appears to be safe with no immediate threats detected.',
    warningUrlRecommendation: 'Exercise caution with this URL. Verify the source and avoid entering sensitive information.',
    warningContentRecommendation: 'This content contains potentially suspicious elements. Proceed with caution.',
    dangerousUrlRecommendation: 'DO NOT visit this URL. It contains multiple indicators of malicious intent and could compromise your security.',
    dangerousContentRecommendation: 'This content appears to be dangerous and should not be trusted. Do not follow any instructions it contains.',

    // Threat Reasons
    insecureHttp: 'Uses insecure HTTP connection instead of HTTPS',
    usesIpAddress: 'Uses IP address instead of domain name (common in malicious URLs)',
    trustedDomain: 'Domain appears to be from a trusted source',
    suspiciousDomain: 'Domain is known to be associated with suspicious activity',
    unusuallyLong: 'URL is unusually long, which can be used to hide malicious intent',
    manySubdomains: 'High number of subdomains can indicate malicious intent',
    specialChars: 'Contains suspicious special characters or encoding',
    suspiciousKeyword: 'Contains suspicious keyword',
    suspiciousTld: 'Uses suspicious top-level domain',
    urlShortener: 'Uses URL shortening service, which can hide the real destination',
    noThreatsDetected: 'No immediate threats detected, but always verify the source',
    encodedContent: 'Contains URL-encoded characters that may hide malicious content',
    unusuallyLongContent: 'Content is unusually long, may contain embedded data',
    noSuspiciousPatterns: 'No suspicious patterns detected in text content',

    // Advanced Intelligence
    advancedIntelligence: 'Advanced Intelligence',
    redirectChain: 'Redirect Chain',
    days: 'days',
    DETECTED: 'DETECTED',
    NOT_FOUND: 'NOT FOUND',
    redirectingMessage: 'URL verified as safe. Redirecting...',
    typosquattingAlert: 'Brand Spoofing Detected!',
    impersonating: 'This site is impersonating',
    attackType: 'Attack Type',
    typosquattingProb: 'Typosquatting ML Risk',
    datasetMatch: 'Exact Dataset Match',
    status: 'Safety Status',
    safeToUse: 'This content is safe to use.',
    exerciseCaution: 'Exercise caution with this content.',
    dangerousDoNotProceed: 'DANGEROUS: Do not proceed.',
    viewTechnicalDetails: 'View Technical Details',
    hideTechnicalDetails: 'Hide Technical Details',
    exportAuditReport: 'Export Audit Report',
    auditBreakdown: 'Technical Audit Breakdown',
    aiClassification: 'AI Threat Classification',
    age: 'Domain Age',
    tldRisk: 'TLD Risk',
    protocol: 'Protocol',
    securityWall: 'Security Wall',
    htmlRisk: 'HTML Risk',
    fullRedirectPath: 'Full Redirect Path',
    signalDetails: 'Signal Details',
    landingPage: 'Final Landing Page',
    originalUrl: 'Original Scanned URL',
    manualUrlInput: 'Analyze URL Directly',
    analyzeNow: 'Analyze Now',
  }
};

export function getTranslation(language: string, key: string): string {
  return (translations.en as any)[key] || key;
}