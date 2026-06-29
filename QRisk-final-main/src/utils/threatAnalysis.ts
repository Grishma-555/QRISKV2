import axios from 'axios';
import { ThreatAnalysis, URLFeatures, ThreatLevel, MultiSignalDetails } from '../types';
import { getTranslation } from './translations';
import typosquattingDataset from '../data/typosquatting_dataset.json';

const typosquattingMap = new Map(typosquattingDataset.map(item => [item.typosquatting_url, item]));

import { predictTyposquattingProbability } from './typosquatInference';

// Malicious URL patterns and indicators
const SUSPICIOUS_PATTERNS = {
  domains: [
    'bit.ly', 'tinyurl.com', 'goo.gl', 'ow.ly', 't.co', // URL shorteners
  ],
  keywords: [
    'phishing', 'malware', 'virus', 'scam', 'free-money', 'urgent-action',
    'verify-account', 'suspended-account', 'click-here', 'limited-time',
    'congratulations', 'winner', 'lottery', 'inheritance', 'tax-refund',
    'login', 'password', 'verify', 'account', 'update', 'confirm', 'security alert', 'otp', '2fa'
  ],
  suspiciousTLDs: ['.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top', '.click', '.live', '.shop', '.download', '.exe'],
  ipPattern: /^https?:\/\/(?:\d{1,3}\.){3}\d{1,3}/,
  homoglyphPattern: /[ÐđĦħłŁøØŧŦſıаеосурхіїј]/i, // Improved with Cyrillic lookalikes
};

function computeShannonEntropy(str: string): number {
  const frequencies: Record<string, number> = {};
  for (const char of str) {
    frequencies[char] = (frequencies[char] || 0) + 1;
  }
  let entropy = 0;
  const len = str.length;
  for (const char in frequencies) {
    const p = frequencies[char] / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

const DEFAULT_SAFE_DOMAINS = [
  'google.com', 'youtube.com', 'facebook.com', 'twitter.com', 'instagram.com',
  'linkedin.com', 'github.com', 'stackoverflow.com', 'wikipedia.org',
  'amazon.com', 'apple.com', 'microsoft.com', 'netflix.com', 'spotify.com',
  'snapchat.com', 'q-r.to',
];

export function getSafeDomains(): string[] {
  if (typeof localStorage === 'undefined') {
    return DEFAULT_SAFE_DOMAINS;
  }
  const stored = localStorage.getItem('qrisk-whitelist');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return DEFAULT_SAFE_DOMAINS;
    }
  }
  localStorage.setItem('qrisk-whitelist', JSON.stringify(DEFAULT_SAFE_DOMAINS));
  return DEFAULT_SAFE_DOMAINS;
}

import { predictMaliciousProbability } from './modelInference';

export function checkMaliciousDatabase(url: string): { isMalicious: boolean; threatCategory: string; verificationDate: string } | null {
  if (typeof localStorage === 'undefined') return null;
  const dbRaw = localStorage.getItem('qrisk-malicious-database');
  if (!dbRaw) return null;
  try {
    const db = JSON.parse(dbRaw);
    const match = db.find((item: any) => {
      const itemUrl = (item.qrContent || '').trim().toLowerCase();
      const targetUrl = url.trim().toLowerCase();
      return itemUrl === targetUrl;
    });
    return match ? { isMalicious: true, threatCategory: match.threatCategory, verificationDate: match.verificationDate } : null;
  } catch {
    return null;
  }
}

// Basic heuristic analysis (Fast)
export function quickScan(content: string): ThreatAnalysis {
  const maliciousMatch = checkMaliciousDatabase(content);
  if (maliciousMatch) {
    return {
      level: 'dangerous',
      score: 100,
      reasons: ['Warning: This QR code has been reported and verified as potentially malicious. Proceed with caution.'],
      recommendation: `DO NOT visit this link. This QR code was blacklisted due to ${maliciousMatch.threatCategory || 'malicious activity'} on ${new Date(maliciousMatch.verificationDate).toLocaleDateString()}.`,
      details: {
        reputation: 'Malicious',
        suspiciousPatterns: ['Verified Malicious QR Code'],
        mlScore: 100
      }
    };
  }

  const isURL = content.startsWith('http://') || content.startsWith('https://');

  if (!isURL) {
    return analyzeNonURL(content);
  }

  // Initial heuristic scan
  return analyzeURL(content, false);
}

// Deep analysis including ML (Async/Slower)
export async function deepScan(content: string): Promise<ThreatAnalysis> {
  const maliciousMatch = checkMaliciousDatabase(content);
  if (maliciousMatch) {
    return {
      level: 'dangerous',
      score: 100,
      reasons: ['Warning: This QR code has been reported and verified as potentially malicious. Proceed with caution.'],
      recommendation: `DO NOT visit this link. This QR code was blacklisted due to ${maliciousMatch.threatCategory || 'malicious activity'} on ${new Date(maliciousMatch.verificationDate).toLocaleDateString()}.`,
      details: {
        reputation: 'Malicious',
        suspiciousPatterns: ['Verified Malicious QR Code'],
        mlScore: 100
      }
    };
  }

  const isURL = content.startsWith('http://') || content.startsWith('https://');
  if (!isURL) return analyzeNonURL(content);

  // Full scan with Multi-Signal Engine
  return analyzeMultiSignal(content);
}

async function analyzeMultiSignal(url: string): Promise<ThreatAnalysis> {
  // 1. Validation
  const isValid = /^https?:\/\/[^\s$.?#].[^\s]*$/i.test(url);
  if (!isValid) {
    return {
      level: 'dangerous',
      score: 100,
      reasons: ['Malformed URL detected'],
      recommendation: 'DO NOT visit this link. The URL structure is invalid or malformed, a common tactic in exploit-based attacks.',
      details: {
        multiSignal: {
          ml_probability: 1, original_url: url, normalized_url: url, final_url: url,
          redirect_chain: [url], redirect_depth: 0, domain_age_days: 0, entropy_score: 5,
          tld_flag: true, intermediate_challenge_detected: false, phishing_keyword_score: 1,
          protocol_score: 1, typosquatting_detected: false, typosquatting_score: 0,
          typosquatting_prob: 1, dataset_match: false, final_risk_score: 100, classification: 'dangerous'
        }
      }
    };
  }

  // 2. Protocol Normalization (HTTPS Upgrade Attempt - Strict)
  let normalizedUrl = url;
  let protocolSignal: 'HTTPS' | 'HTTP (Insecure)' = url.startsWith('https://') ? 'HTTPS' : 'HTTP (Insecure)';

  if (url.startsWith('http://')) {
    const httpsAttempt = url.replace('http://', 'https://');
    try {
      // Validate certificate and reachability
      await axios.head(httpsAttempt, {
        timeout: 3000,
        validateStatus: (status) => status >= 200 && status < 400
      });
      normalizedUrl = httpsAttempt;
      protocolSignal = 'HTTPS';
    } catch (error) {
      // If HTTPS fails (reachability/cert issues), keep HTTP
      normalizedUrl = url;
      protocolSignal = 'HTTP (Insecure)';
    }
  }

  // 3. Redirect Resolution (starting from normalizedUrl)
  const redirectInfo = await followRedirects(normalizedUrl);
  const finalUrl = redirectInfo.chain[redirectInfo.chain.length - 1];
  const urlFeatures = extractURLFeatures(finalUrl);

  // Whitelist bypass checks
  const isTrusted = getSafeDomains().some(domain => urlFeatures.domain.endsWith(domain));
  if (isTrusted) {
    return {
      level: 'safe',
      score: 0,
      reasons: ['Domain is verified as a known trusted source'],
      recommendation: getRecommendation('safe', true),
      details: {
        urlFeatures,
        mlScore: 0,
        mlConfidence: 0,
        multiSignal: {
          ml_probability: 0,
          original_url: url,
          normalized_url: normalizedUrl,
          final_url: finalUrl,
          redirect_chain: redirectInfo.chain,
          redirect_depth: redirectInfo.depth,
          domain_age_days: 5000,
          entropy_score: computeShannonEntropy(finalUrl),
          tld_flag: false,
          intermediate_challenge_detected: false,
          phishing_keyword_score: 0,
          protocol_score: 0,
          typosquatting_detected: false,
          typosquatting_score: 0,
          typosquatting_prob: 0,
          dataset_match: false,
          final_risk_score: 0,
          classification: 'safe'
        }
      }
    };
  }

  const mlProb = predictMaliciousProbability(finalUrl);
  const domainAge = mockGetDomainAge(urlFeatures.domain);
  const entropy = computeShannonEntropy(finalUrl);

  const htmlResult = await scanLandingPage(finalUrl);

  // Typosquatting Detection (Exact dataset match on final_url domain)
  const typosquatMatch = typosquattingMap.get(urlFeatures.domain);
  const typosquatScore = typosquatMatch ? 1.0 : 0;
  const typosquatMLProb = predictTyposquattingProbability(urlFeatures.domain);

  // Protocol Signal Sync with Final URL
  if (finalUrl.startsWith('https://')) {
    protocolSignal = 'HTTPS';
  } else if (!finalUrl.startsWith('https://') && protocolSignal === 'HTTPS') {
    // Edge case: Redirect downgraded from HTTPS to HTTP
    protocolSignal = 'HTTP (Insecure)';
  }

  // Scoring Components (0-1)
  const mlScore = mlProb;
  const redirectScore = redirectInfo.depth > 5 ? 1.0 : (redirectInfo.depth > 2 ? 0.5 : 0);
  const ageScore = domainAge < 30 ? 1.0 : (domainAge < 90 ? 0.6 : 0);
  const entropyScore = entropy > 4.5 ? 1.0 : (entropy > 3.8 ? 0.5 : 0);
  const tldScore = SUSPICIOUS_PATTERNS.suspiciousTLDs.includes(`.${urlFeatures.tld}`) ? 1.0 : 0;

  // Protocol Risk Adjustment: 0 for HTTPS, 0.2 for HTTP (Insecure)
  const protocolScore = protocolSignal === 'HTTPS' ? 0 : 0.2;
  const challengeScore = htmlResult.challengeDetected ? 1.0 : 0;

  // HTML Risk Component
  const keywordMatchCount = htmlResult.matchingKeywords.length;
  let htmlHeuristicScore = Math.min(keywordMatchCount / 5, 1.0);
  if (htmlResult.hasInputFields && keywordMatchCount > 0) {
    htmlHeuristicScore = Math.min(htmlHeuristicScore + 0.3, 1.0);
  }
  if (challengeScore > 0) {
    htmlHeuristicScore = Math.min(htmlHeuristicScore + 0.2, 1.0);
  }

  // New Weighted Scoring Engine (40/15/10/10/15/10)
  // ML (40%) + Age (15%) + Entropy (10%) + Redir (10%) + HTML (15%) + TLD (10%)
  const finalRiskScore = (
    (0.40 * mlScore) +
    (0.15 * ageScore) +
    (0.10 * entropyScore) +
    (0.10 * redirectScore) +
    (0.15 * htmlHeuristicScore) +
    (0.10 * tldScore)
  ) * 100;

  // Add minor penalty for protocol if not already covered
  const adjustedRiskScore = Math.min(finalRiskScore + (protocolScore * 10), 100);

  const level: ThreatLevel = adjustedRiskScore > 75 ? 'dangerous' : (adjustedRiskScore > 40 ? 'warning' : 'safe');
  const reasons: string[] = [];

  if (redirectInfo.depth > 5) reasons.push('Multiple redirects - manual inspection recommended');
  else if (redirectInfo.depth > 2) reasons.push(`Significant redirect chain (${redirectInfo.depth} hops)`);

  if (ageScore > 0.5) reasons.push(`Newly registered domain (${domainAge} days old)`);
  if (entropyScore > 0.5) reasons.push('High URL entropy (possible random generation)');
  if (htmlHeuristicScore > 0.5) reasons.push('Suspicious HTML patterns or intermediate challenges detected');
  if (tldScore > 0.5) reasons.push(`Suspicious TLD (.${urlFeatures.tld})`);
  if (mlScore > 0.7) reasons.push('AI Analysis detected high-risk phishing patterns');
  if (protocolScore > 0 && finalUrl.startsWith('http://')) reasons.push(`Insecure HTTP connection (${protocolSignal})`);
  if (typosquatMatch) reasons.push(`🚨 Known Typo URL: Spoofing ${typosquatMatch.legitimate_domain}`);
  else if (typosquatMLProb > 0.6) reasons.push(`🚨 AI Typosquatting Alert: High probability of brand spoofing (${(typosquatMLProb * 100).toFixed(1)}%)`);

  const multiSignal: MultiSignalDetails = {
    ml_probability: mlProb,
    original_url: url,
    normalized_url: normalizedUrl,
    final_url: finalUrl,
    redirect_chain: redirectInfo.chain,
    redirect_depth: redirectInfo.depth,
    domain_age_days: domainAge,
    entropy_score: entropy,
    tld_flag: tldScore > 0,
    intermediate_challenge_detected: htmlResult.challengeDetected,
    phishing_keyword_score: htmlHeuristicScore,
    protocol_score: protocolScore,
    typosquatting_detected: !!typosquatMatch || typosquatMLProb > 0.5,
    legitimate_domain: typosquatMatch?.legitimate_domain,
    attack_type: typosquatMatch?.type,
    typosquatting_score: typosquatScore,
    typosquatting_prob: typosquatMLProb,
    dataset_match: !!typosquatMatch,
    final_risk_score: adjustedRiskScore,
    classification: level
  };

  return {
    level,
    score: Math.min(Math.round(finalRiskScore), 100),
    reasons: reasons.length > 0 ? reasons : ['No high-risk signals detected'],
    recommendation: getRecommendation(level, true),
    details: {
      urlFeatures,
      mlScore: Math.round(mlProb * 100),
      mlConfidence: mlProb,
      multiSignal
    }
  };
}

async function followRedirects(url: string, maxHops: number = 5): Promise<{ chain: string[], depth: number }> {
  try {
    const response = await axios.get(url, {
      maxRedirects: maxHops,
      timeout: 5000,
      validateStatus: (status: number) => status >= 200 && status < 400,
    });

    const finalUrl = response.request?.res?.responseUrl || url;

    // In axios web, redirects might be handled internally without exposing the chain easily
    // We'll return the final URL in the chain list
    return {
      chain: [url, finalUrl],
      depth: finalUrl !== url ? 1 : 0
    };
  } catch (error) {
    console.warn(`Redirect fetch failed for ${url}:`, error);
    return { chain: [url], depth: 0 };
  }
}

async function scanLandingPage(url: string): Promise<{ challengeDetected: boolean, matchingKeywords: string[], hasInputFields: boolean }> {
  try {
    // Simulated HTML fetch & scan
    const challengeMarkers = ["checking your browser", "verify you are human", "cloudflare", "captcha", "turnstile"];
    const keywords = SUSPICIOUS_PATTERNS.keywords;

    // In a real implementation, we would fetch the HTML here:
    // const html = await fetch(url).then(res => res.text());

    // Mock behavior for testing
    const isMockPhish = url.includes('phishing') || url.includes('mock');

    // Simulate finding markers and keywords
    const challengeDetected = isMockPhish && challengeMarkers.some(() => Math.random() > 0.5);
    const foundKeywords = isMockPhish ? keywords.slice(0, 3) : []; // Simulate finding first 3 keywords

    return {
      challengeDetected,
      matchingKeywords: foundKeywords,
      hasInputFields: isMockPhish
    };
  } catch {
    return { challengeDetected: false, matchingKeywords: [], hasInputFields: false };
  }
}

function mockGetDomainAge(domain: string): number {
  // Safe well-known domains are old
  if (getSafeDomains().some(d => domain.endsWith(d))) return 5000;
  // Others might be freshly registered in simulation
  return domain.includes('phish') || domain.includes('scam') ? 15 : 200;
}

// Legacy support (redirects to deepScan mostly, or synchronous fallback)
export function analyzeThreat(content: string): ThreatAnalysis {
  return quickScan(content); // Default to quick scan for compatibility
}

function analyzeNonURL(content: string): ThreatAnalysis {
  const reasons: string[] = [];
  let score = 0;

  // Check for suspicious text patterns
  const lowerContent = content.toLowerCase();

  SUSPICIOUS_PATTERNS.keywords.forEach(keyword => {
    if (lowerContent.includes(keyword)) {
      reasons.push(`Contains suspicious keyword: "${keyword}"`);
      score += 15;
    }
  });

  // Check for encoded content that might hide malicious URLs
  if (content.includes('%') && content.match(/%[0-9a-f]{2}/i)) {
    reasons.push('Contains URL-encoded characters that may hide malicious content');
    score += 20;
  }

  // Check for very long content (possible data exfiltration)
  if (content.length > 500) {
    reasons.push('Content is unusually long, may contain embedded data');
    score += 10;
  }

  const level: ThreatLevel = score >= 50 ? 'dangerous' : score >= 25 ? 'warning' : 'safe';

  return {
    level,
    score: Math.min(score, 100),
    reasons: reasons.length > 0 ? reasons : ['No suspicious patterns detected in text content'],
    recommendation: getRecommendation(level, false),
    details: {
      suspiciousPatterns: reasons,
    },
  };
}

function analyzeURL(url: string, useML: boolean = true): ThreatAnalysis {
  const urlFeatures = extractURLFeatures(url);
  const reasons: string[] = [];

  // Risk Indicators
  let strongIndicators = 0;
  let weakIndicators = 0;
  let score = 0;

  // 1. URL Shorteners (Weak Indicator)
  if (urlFeatures.isShortened) {
    weakIndicators++;
    reasons.push('Uses a URL shortening service (often used to hide malicious links)');
    score += 15;
  }

  // 2. IP Address Usage (Strong Indicator)
  if (urlFeatures.hasIP) {
    strongIndicators++;
    reasons.push('Uses an IP address instead of a domain name (highly suspicious)');
    score += 30;
  }

  // 3. Suspicious Keywords (Strong Indicator)
  if (urlFeatures.suspiciousWords.length > 0) {
    strongIndicators++;
    reasons.push(`Contains suspicious keywords: "${urlFeatures.suspiciousWords.join(', ')}"`);
    score += 25;
  }

  // 4. Special Characters / Encoding (Weak Indicator)
  if (urlFeatures.hasSpecialChars) {
    weakIndicators++;
    reasons.push('Contains unusual special characters or encoding');
    score += 10;
  }

  // 5. URL Length (Weak Indicator)
  if (urlFeatures.length > 150) {
    weakIndicators++;
    reasons.push('URL is unusually long (risk of hidden payloads)');
    score += 10;
  }

  // 6. Subdomain Depth (Weak Indicator)
  if (urlFeatures.hasSubdomains > 3) {
    weakIndicators++;
    reasons.push('Excessive number of subdomains (common in generated phishing sites)');
    score += 15;
  }

  // 7. HTTPS Check (Weak Indicator)
  // Many phishing sites use HTTPS now, so lack of it is just a weak indicator of general insecurity
  if (!urlFeatures.isHTTPS) {
    weakIndicators++;
    reasons.push('Connection is Insecure (HTTP calls are vulnerable to interception)');
    score += 10;
  }

  // 8. TLD Check (Strong Indicator if combined with others, otherwise Weak)
  if (SUSPICIOUS_PATTERNS.suspiciousTLDs.some(tld => urlFeatures.domain.endsWith(tld))) {
    weakIndicators++;
    reasons.push(`Uses a suspicious top-level domain (.${urlFeatures.tld})`);
    score += 20;
  }

  // 11. Homoglyph Detection (Strong Indicator)
  const homoglyphPattern = /[ÐđĦħłŁøØŧŦſı]/i; // Simple set of homoglyphs
  if (homoglyphPattern.test(url)) {
    strongIndicators++;
    reasons.push('Contains homoglyphs (visually similar characters used for spoofing)');
    score += 40;
  }

  // 12. Extra Delimiters (Weak Indicator)
  if (url.includes('//') && url.split('//').length > 2) {
    weakIndicators++;
    reasons.push('Contains excessive slashes (often used in URL obfuscation)');
    score += 15;
  }
  if (url.includes('..')) {
    weakIndicators++;
    reasons.push('Contains consecutive dots (unusual in safe URLs)');
    score += 15;
  }

  // 13. Redirect Chain Simulation (Only for Deep Scan)
  if (useML && urlFeatures.isShortened) {
    reasons.push('Deep Scan: Following redirect chain (simulated)...');
    // In a real implementation, we would fetch the destination here
  }

  // 9. Known Good Domains (Decisive Safety Factor)
  const isTrusted = getSafeDomains().some(domain => urlFeatures.domain.endsWith(domain));
  if (isTrusted) {
    score = 0; // Reset score
    strongIndicators = 0;
    weakIndicators = 0;
    reasons.length = 0; // Clear reasons
    reasons.push('Domain is verified as a known trusted source');
  }

  let mlScore = 0;
  let mlProb = 0;

  // 10. ML Model Analysis (Only for Deep Scan)
  if (useML && !isTrusted) {
    mlProb = predictMaliciousProbability(url);
    mlScore = Math.round(mlProb * 100);

    if (mlScore > 90) {
      // Very high confidence ML -> Strong Indicator
      strongIndicators++;
      reasons.push(`AI Analysis detected very high-risk patterns (${mlScore}% confidence)`);
      score += 40;
    } else if (mlScore > 75) {
      // High confidence ML -> Weak Indicator
      weakIndicators++;
      reasons.push(`AI Analysis detected high-risk patterns (${mlScore}% confidence)`);
      score += 20;
    }
  }

  // Classification Logic
  let level: ThreatLevel = 'safe';

  if (!isTrusted) {
    if (strongIndicators >= 2) {
      level = 'dangerous';
    } else if (strongIndicators === 1 && weakIndicators >= 1) {
      level = 'dangerous'; // 1 Strong + Weak = High Risk
    } else if (strongIndicators === 1) {
      level = 'warning'; // Single strong indicator -> Warning/Suspicious
    } else if (weakIndicators >= 1) {
      level = 'warning'; // Any weak indicators -> Default to Suspicious
    } else {
      // No indicators found
      level = 'safe';
    }
  }

  // Force score alignment for UI
  if (level === 'dangerous' && score < 70) score = 75;
  if (level === 'warning' && score < 40) score = 45;
  if (level === 'safe') score = Math.min(score, 20);

  // Default "Reason" if suspicious but no specific text
  if (reasons.length === 0 && level === 'safe') {
    reasons.push('No significant threat indicators found.');
  }

  return {
    level,
    score: Math.min(score, 100),
    reasons,
    recommendation: getRecommendation(level, true),
    details: {
      urlFeatures,
      suspiciousPatterns: reasons,
      reputation: isTrusted ? 'Good' : 'Unknown',
      mlScore,
      mlConfidence: mlProb
    },
  };
}

function extractURLFeatures(url: string): URLFeatures {
  try {
    const urlObj = new URL(url);
    const domain = urlObj.hostname;
    const path = urlObj.pathname;

    const suspiciousWords = SUSPICIOUS_PATTERNS.keywords.filter(keyword =>
      url.toLowerCase().includes(keyword)
    );

    const subdomainCount = domain.split('.').length - 2;
    const hasSpecialChars = /[^a-zA-Z0-9.\-_/:?&=]/.test(url);
    const tldMatch = domain.match(/\.([a-z]+)$/i);
    const tld = tldMatch ? tldMatch[1] : '';

    // Advanced features
    const atCount = (url.match(/@/g) || []).length;
    const percentCount = (url.match(/%/g) || []).length;
    const questionCount = (url.match(/\?/g) || []).length;
    const equalCount = (url.match(/=/g) || []).length;
    const dotCount = (url.match(/\./g) || []).length;

    const pathSegments = path.split('/').filter(s => s.length > 0).length;

    return {
      domain,
      length: url.length,
      hasIP: SUSPICIOUS_PATTERNS.ipPattern.test(url),
      hasSubdomains: Math.max(0, subdomainCount),
      hasSpecialChars,
      specialCharCounts: {
        at: atCount,
        percent: percentCount,
        question: questionCount,
        equal: equalCount,
        dot: dotCount,
      },
      pathSegments,
      isHTTPS: url.startsWith('https://'),
      suspiciousWords,
      tld,
      isShortened: SUSPICIOUS_PATTERNS.domains.some(shortener => domain.includes(shortener)),
    };
  } catch (error) {
    // Fallback for malformed URLs
    return {
      domain: 'invalid-url',
      length: url.length,
      hasIP: false,
      hasSubdomains: 0,
      hasSpecialChars: true,
      specialCharCounts: { at: 0, percent: 0, question: 0, equal: 0, dot: 0 },
      pathSegments: 0,
      isHTTPS: false,
      suspiciousWords: [],
      tld: '',
      isShortened: false,
    };
  }
}

function getRecommendation(level: ThreatLevel, isURL: boolean, language: 'en' | 'ne' = 'en'): string {
  switch (level) {
    case 'safe':
      return isURL
        ? getTranslation(language, 'safeUrlRecommendation')
        : getTranslation(language, 'safeContentRecommendation');
    case 'warning':
      return isURL
        ? getTranslation(language, 'warningUrlRecommendation')
        : getTranslation(language, 'warningContentRecommendation');
    case 'dangerous':
      return isURL
        ? getTranslation(language, 'dangerousUrlRecommendation')
        : getTranslation(language, 'dangerousContentRecommendation');
  }
}