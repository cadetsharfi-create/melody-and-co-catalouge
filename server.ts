import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { DEFAULT_PRODUCTS, DEFAULT_CATEGORIES, DEFAULT_PROJECTS } from "./src/db";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// Database Files Path setup for shared server persistence
const PRODUCTS_FILE = path.join(process.cwd(), "data-products.json");
const CATEGORIES_FILE = path.join(process.cwd(), "data-categories.json");
const SETTINGS_FILE = path.join(process.cwd(), "data-settings.json");
const ADMINS_FILE = path.join(process.cwd(), "data-admins.json");
const AUDIT_LOGS_FILE = path.join(process.cwd(), "data-audit-logs.json");
const PROJECTS_FILE = path.join(process.cwd(), "data-projects.json");
const BRANDS_FILE = path.join(process.cwd(), "data-brands.json");
const SERVICES_FILE = path.join(process.cwd(), "data-services.json");
const INQUIRIES_FILE = path.join(process.cwd(), "data-inquiries.json");

// Safe file I/O operations
function readJsonFile(filePath: string, fallback: any = null) {
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, "utf-8");
      return JSON.parse(data);
    }
  } catch (err) {
    console.error(`Error reading file ${filePath}:`, err);
  }
  return fallback;
}

function writeJsonFile(filePath: string, data: any) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
    return true;
  } catch (err) {
    console.error(`Error writing file ${filePath}:`, err);
    return false;
  }
}

// Security & Password Hashing
const HASH_SALT = "melody_salt_123!";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + HASH_SALT).digest("hex");
}

function isSha256(str: string): boolean {
  return /^[0-9a-f]{64}$/i.test(str);
}

function verifyPassword(inputPassword: string, storedPasswordHashOrPlain: string): boolean {
  if (inputPassword === storedPasswordHashOrPlain) {
    return true;
  }
  const hashedInput = hashPassword(inputPassword);
  return hashedInput === storedPasswordHashOrPlain;
}

// Seeding Default Accounts with Securely Hashed Passwords if file doesn't exist
const DEFAULT_PRESEED_ADMINS = [
  {
    id: "admin-super",
    email: "master@company.com",
    username: "master",
    fullName: "Master Admin",
    password: hashPassword("admin"), // "admin" pre-hashed securely
    role: "super",
    disabled: false,
    profilePic: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=200&auto=format&fit=crop"
  },
  {
    id: "admin-general",
    email: "admin@company.com",
    username: "admin",
    fullName: "Hasan Mahmud",
    password: hashPassword("admin"), // "admin" pre-hashed securely
    role: "admin",
    disabled: false,
    profilePic: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=200&auto=format&fit=crop"
  },
  {
    id: "admin-sharfiria",
    email: "sharfiria@gmail.com",
    username: "sharfiria",
    fullName: "Sharfi Ria",
    password: hashPassword("1914"),
    role: "super",
    disabled: false,
    profilePic: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=200&auto=format&fit=crop"
  },
  {
    id: "admin-cadetsharfi",
    email: "cadetsharfi@gmail.com",
    username: "sharfi35",
    fullName: "Sharfi",
    password: hashPassword("1914"),
    role: "admin",
    disabled: false,
    profilePic: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=200&auto=format&fit=crop"
  }
];

let adminsList = DEFAULT_PRESEED_ADMINS;
if (fs.existsSync(ADMINS_FILE)) {
  try {
    adminsList = readJsonFile(ADMINS_FILE, DEFAULT_PRESEED_ADMINS);
  } catch (e) {
    adminsList = DEFAULT_PRESEED_ADMINS;
  }
}

// Ensure the specific user accounts requested are in the list with active status
const targetEmails = ["sharfiria@gmail.com", "cadetsharfi@gmail.com"];
targetEmails.forEach((email) => {
  const normalized = email.toLowerCase().trim();
  const exists = adminsList.some((a: any) => a.email.toLowerCase().trim() === normalized);
  if (!exists) {
    adminsList.push({
      id: "admin-" + email.split("@")[0],
      email: normalized,
      username: email.split("@")[0],
      fullName: email.split("@")[0] === "sharfiria" ? "Sharfi Ria" : "Sharfi",
      password: "1914", // plain, will be auto-hashed below
      role: email.split("@")[0] === "sharfiria" ? "super" : "admin",
      disabled: false,
      profilePic: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=200&auto=format&fit=crop"
    });
  }
});

// Auto-migrate passwords to hashes if any are plain
const processedAdmins = adminsList.map((adm: any) => {
  const updated = { ...adm };
  if (updated.password && !isSha256(updated.password)) {
    updated.password = hashPassword(updated.password);
  }
  return updated;
});

writeJsonFile(ADMINS_FILE, processedAdmins);

// Seed catalog and project databases on startup with default sets if empty/non-existent
if (!fs.existsSync(PRODUCTS_FILE) || !Array.isArray(readJsonFile(PRODUCTS_FILE)) || readJsonFile(PRODUCTS_FILE).length === 0) {
  writeJsonFile(PRODUCTS_FILE, DEFAULT_PRODUCTS);
}

if (!fs.existsSync(CATEGORIES_FILE) || !Array.isArray(readJsonFile(CATEGORIES_FILE)) || readJsonFile(CATEGORIES_FILE).length === 0) {
  writeJsonFile(CATEGORIES_FILE, DEFAULT_CATEGORIES);
}

if (!fs.existsSync(PROJECTS_FILE) || !Array.isArray(readJsonFile(PROJECTS_FILE)) || readJsonFile(PROJECTS_FILE).length === 0) {
  writeJsonFile(PROJECTS_FILE, DEFAULT_PROJECTS);
}

const DEFAULT_BRANDS = [
  {
    id: "brand-sterling",
    name: "STERLING BY MUSICMAN",
    slug: "sterling-by-musicman",
    description: "Professionally crafted guitars and basses inspired by the legendary Ernie Ball Music Man designs, offering high-fidelity sound and premium ergonomics.",
    logo: "https://images.unsplash.com/photo-1550985616-10810253b84d?q=80&w=200&auto=format&fit=crop",
    status: "active",
    displayOrder: 1
  },
  {
    id: "brand-gguitar",
    name: "GGuitar Acoustics",
    slug: "gguitar-acoustics",
    description: "Premium handcrafted acoustic stringed instruments engineered with select resonance tone-woods for deep, warm acoustic sound projection.",
    logo: "https://images.unsplash.com/photo-1510915361894-db8b60106cb1?q=80&w=200&auto=format&fit=crop",
    status: "active",
    displayOrder: 2
  }
];

const DEFAULT_SERVICES = [
  {
    id: "sales",
    title: "Sales & Wholesale Distribution",
    banner: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?q=80&w=1200&auto=format&fit=crop",
    description: "We provide studio-grade acoustic hardware, high-fidelity audio monitors, and premium handcrafted musical instruments at wholesale distribution scale. Our sales team works directly with studios, educational institutions, retail showrooms, and professional musicians to build custom orders optimized for volume, specifications, and custom branding requirements.",
    images: [
      "https://images.unsplash.com/photo-1556740738-b6a63e27c4df?q=80&w=600&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1556741533-974210443419?q=80&w=600&auto=format&fit=crop"
    ],
    documents: [
      { title: "Corporate Sales Brochure 2026", dataUrl: "", fileName: "sales_brochure_2026.pdf" }
    ],
    contactInfo: "sales@melodyacoustics.com | +1 (555) 019-2831",
    ctaText: "Inquire About Commercial Sales"
  },
  {
    id: "consultation",
    title: "Acoustic Consultation & Design",
    banner: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=1200&auto=format&fit=crop",
    description: "Our certified acousticians offer precise workspace noise diagnostics, reverberation calculations, and custom structural layout planning. Whether building a master-class recording studio, an active corporate conference hall, or a home theater environment, we consult on proper absorption coefficient pairings, wave diffusers, and bass traps placement to reach flat frequency responses.",
    images: [
      "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?q=80&w=600&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1516280440614-37939bbacd6a?q=80&w=600&auto=format&fit=crop"
    ],
    documents: [
      { title: "Acoustic Planning Spec-Sheet", dataUrl: "", fileName: "acoustic_spec_sheet.pdf" }
    ],
    contactInfo: "consult@melodyacoustics.com | +1 (555) 019-2832",
    ctaText: "Schedule an Acoustic Diagnostic Session"
  },
  {
    id: "installation",
    title: "On-Site Installation Services",
    banner: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?q=80&w=1200&auto=format&fit=crop",
    description: "Proper placement is half of the acoustic equation. Our veteran engineers provide complete, clean, structurally sound on-site assembly, wiring, and wall/ceiling mount integrations. We follow rigid safety standards to install acoustic timber paneling, ceiling clouds, heavy-duty monitor mounts, and complete signal path routing to get your system calibrated and active immediately.",
    images: [
      "https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=600&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1504307651254-35680f356dfd?q=80&w=600&auto=format&fit=crop"
    ],
    documents: [
      { title: "Standard Installation SLA & Safety Guidelines", dataUrl: "data:application/pdf;base64,JVBERi0xLjQKJbXtrv0KMSAwIG9iagogIDw8IC9UeXBlIC9DYXRhbG9nCiAgICAgL1BhZ2VzIDIgMCBSCgogID4+CmVuZG9iagoyIDAgb2JqCiAgPDwgL1R5cGUgL1BhZ2VzCiAgICAgL0tpZHMgWyAzIDAgUiBdCiAgICAgL0NvdW50IDEKICA+PgplbmRvYmoKMyAwIG9iagogIDw8IC9UeXBlIC9QYWdlCiAgICAgL1BhcmVudCAyIDAgUgogICAgIC9SZXNvdXJjZXMgPDwgL0ZvbnQgPDwgL0YxIDQgMCBSID4+ID4+CiAgICAgL01lZGlhQm94IFsgMCAwIDU5NSA4NDIgXQogICAgIC9Db250ZW50cyA1IDAgUgogID4+CmVuZG9iago0IDAgb2JqCiAgPDwgL1R5cGUgL0ZvbnQKICAgICAvU3VidHlwZSAvVHlwZTEKICAgICAvQmFzZUZvbnQgL0hlbHZldGljYQogID4+CmVuZG9iago1IDAgb2JqCiAgPDwgL0xlbmd0aCA3MwogID4+CnN0cmVhbQpCVAovRjEgMjQgVGYKMTAwIDcwMCBUZAooU2FtcGxlIERvY3VtZW50KSBUagogRVQKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTcgMDAwMDAgbiAKMDAwMDAwMDA3MyAwMDAwMCBuIAowMDAwMDAwMTMzIDAwMDAwIG4gCjAwMDAwMDAyNDQgMDAwMDAgbiAKMDAwMDAwMDMxMyAwMDAwMCBuIAp0cmFpbGVyCiAgPDwgL1NpemUgNgogICAgIC9Sb290IDEgMCBSCgogID4+CnN0YXJ0eHJlZgogNDM3CiUlRU9G", fileName: "standard_document.pdf" }
    ],
    contactInfo: "install@melodyacoustics.com | +1 (555) 019-2833",
    ctaText: "Request Installation Quote"
  },
  {
    id: "warranty",
    title: "Warranty & Quality Support",
    banner: "https://images.unsplash.com/photo-1531403009284-440f080d1e12?q=80&w=1200&auto=format&fit=crop",
    description: "Every purchase is backed by our comprehensive warranty coverage. We stand behind the premium materials, structural joinery, and electronic stability of all our distributed equipment. If any manufacturing discrepancies arise, our team handles hardware exchanges, structural repairs, or testing quickly, ensuring minimal downtime for your commercial or home operations.",
    images: [
      "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?q=80&w=600&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1521791136368-1a46827d0515?q=80&w=600&auto=format&fit=crop"
    ],
    documents: [
      { title: "Comprehensive Warranty Claim Guidelines", dataUrl: "data:application/pdf;base64,JVBERi0xLjQKJbXtrv0KMSAwIG9iagogIDw8IC9UeXBlIC9DYXRhbG9nCiAgICAgL1BhZ2VzIDIgMCBSCgogID4+CmVuZG9iagoyIDAgb2JqCiAgPDwgL1R5cGUgL1BhZ2VzCiAgICAgL0tpZHMgWyAzIDAgUiBdCiAgICAgL0NvdW50IDEKICA+PgplbmRvYmoKMyAwIG9iagogIDw8IC9UeXBlIC9QYWdlCiAgICAgL1BhcmVudCAyIDAgUgogICAgIC9SZXNvdXJjZXMgPDwgL0ZvbnQgPDwgL0YxIDQgMCBSID4+ID4+CiAgICAgL01lZGlhQm94IFsgMCAwIDU5NSA4NDIgXQogICAgIC9Db250ZW50cyA1IDAgUgogID4+CmVuZG9iago0IDAgb2JqCiAgPDwgL1R5cGUgL0ZvbnQKICAgICAvU3VidHlwZSAvVHlwZTEKICAgICAvQmFzZUZvbnQgL0hlbHZldGljYQogID4+CmVuZG9iago1IDAgb2JqCiAgPDwgL0xlbmd0aCA3MwogID4+CnN0cmVhbQpCVAovRjEgMjQgVGYKMTAwIDcwMCBUZAooU2FtcGxlIERvY3VtZW50KSBUagogRVQKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTcgMDAwMDAgbiAKMDAwMDAwMDA3MyAwMDAwMCBuIAowMDAwMDAwMTMzIDAwMDAwIG4gCjAwMDAwMDAyNDQgMDAwMDAgbiAKMDAwMDAwMDMxMyAwMDAwMCBuIAp0cmFpbGVyCiAgPDwgL1NpemUgNgogICAgIC9Sb290IDEgMCBSCgogID4+CnN0YXJ0eHJlZgogNDM3CiUlRU9G", fileName: "warranty_policy.pdf" }
    ],
    contactInfo: "warranty@melodyacoustics.com | +1 (555) 019-2834",
    ctaText: "Submit Warranty Claim Form"
  },
  {
    id: "after-sales",
    title: "After Sales Service & Optimization",
    banner: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1200&auto=format&fit=crop",
    description: "Our partnership doesn't end at the register. We provide continuous optimization checks, firmware upgrades, cabinet cleaning/resealing tips, and structural acoustical re-calibration over time. As your hardware matures or your workspace footprint expands, we guide you on upgrade paths, complementary product matching, and system tuning to sustain elite performance.",
    images: [
      "https://images.unsplash.com/photo-1513151233558-d860c5398176?q=80&w=600&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1542744094-3a31f103e35f?q=80&w=600&auto=format&fit=crop"
    ],
    documents: [
      { title: "Long-term Maintenance & Calibration Manual", dataUrl: "data:application/pdf;base64,JVBERi0xLjQKJbXtrv0KMSAwIG9iagogIDw8IC9UeXBlIC9DYXRhbG9nCiAgICAgL1BhZ2VzIDIgMCBSCgogID4+CmVuZG9iagoyIDAgb2JqCiAgPDwgL1R5cGUgL1BhZ2VzCiAgICAgL0tpZHMgWyAzIDAgUiBdCiAgICAgL0NvdW50IDEKICA+PgplbmRvYmoKMyAwIG9iagogIDw8IC9UeXBlIC9QYWdlCiAgICAgL1BhcmVudCAyIDAgUgogICAgIC9SZXNvdXJjZXMgPDwgL0ZvbnQgPDwgL0YxIDQgMCBSID4+ID4+CiAgICAgL01lZGlhQm94IFsgMCAwIDU5NSA4NDIgXQogICAgIC9Db250ZW50cyA1IDAgUgogID4+CmVuZG9iago0IDAgb2JqCiAgPDwgL1R5cGUgL0ZvbnQKICAgICAvU3VidHlwZSAvVHlwZTEKICAgICAvQmFzZUZvbnQgL0hlbHZldGljYQogID4+CmVuZG9iago1IDAgb2JqCiAgPDwgL0xlbmd0aCA3MwogID4+CnN0cmVhbQpCVAovRjEgMjQgVGYKMTAwIDcwMCBUZAooU2FtcGxlIERvY3VtZW50KSBUagogRVQKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTcgMDAwMDAgbiAKMDAwMDAwMDA3MyAwMDAwMCBuIAowMDAwMDAwMTMzIDAwMDAwIG4gCjAwMDAwMDAyNDQgMDAwMDAgbiAKMDAwMDAwMDMxMyAwMDAwMCBuIAp0cmFpbGVyCiAgPDwgL1NpemUgNgogICAgIC9Sb290IDEgMCBSCgogID4+CnN0YXJ0eHJlZgogNDM3CiUlRU9G", fileName: "maintenance_guide.pdf" }
    ],
    contactInfo: "support@melodyacoustics.com | +1 (555) 019-2835",
    ctaText: "Request Post-Purchase Consultation"
  }
];

if (!fs.existsSync(BRANDS_FILE) || !Array.isArray(readJsonFile(BRANDS_FILE)) || readJsonFile(BRANDS_FILE).length === 0) {
  writeJsonFile(BRANDS_FILE, DEFAULT_BRANDS);
}

if (!fs.existsSync(SERVICES_FILE) || !Array.isArray(readJsonFile(SERVICES_FILE)) || readJsonFile(SERVICES_FILE).length === 0) {
  writeJsonFile(SERVICES_FILE, DEFAULT_SERVICES);
}

// In-Memory Session and Brute-force Tracking
interface Session {
  userId: string;
  email: string;
  username: string;
  fullName: string;
  role: string;
  profilePic?: string;
  lastActive: number;
  permissions?: string[];
}

const activeSessions = new Map<string, Session>();
const failedAttempts = new Map<string, { count: number; lockUntil: number }>();

// Activity Audit Log Logger
function logActivity(email: string, username: string, action: string, details: string) {
  try {
    const logs = readJsonFile(AUDIT_LOGS_FILE, []);
    const newLog = {
      id: "log-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
      email,
      username,
      timestamp: new Date().toISOString(),
      action,
      details
    };
    logs.unshift(newLog);
    writeJsonFile(AUDIT_LOGS_FILE, logs.slice(0, 1000)); // Cap logs at 1000 items
  } catch (err) {
    console.error("Failed to append audit log:", err);
  }
}

// Authenticate session from HTTP header Bearer token
function getSessionUser(req: any): Session | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.split(" ")[1];
  const session = activeSessions.get(token);
  if (!session) {
    return null;
  }
  
  // Inactivity check: 15 minutes of quiet time triggers auto-expiration
  const now = Date.now();
  if (now - session.lastActive > 15 * 60 * 1000) {
    activeSessions.delete(token);
    return null;
  }
  
  session.lastActive = now; // update activity timestamp
  return session;
}

// Express Authorization Middleware
function requireAuth(allowedRoles?: string[]) {
  return (req: any, res: any, next: any) => {
    const session = getSessionUser(req);
    if (!session) {
      return res.status(401).json({ error: "Session expired or unauthorized. Please authenticate again." });
    }
    
    // Role-based Access Control checks (Super role has master privileges bypass)
    if (allowedRoles && !allowedRoles.includes(session.role) && session.role !== "super") {
      return res.status(403).json({ error: "Access denied. Your assigned role has insufficient privileges." });
    }
    
    req.user = session;
    next();
  };
}

const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  super: ['manage_inventory', 'manage_categories', 'manage_branding', 'manage_access', 'view_audit_logs', 'view_analytics', 'manage_services'],
  admin: ['manage_inventory', 'manage_categories', 'manage_branding', 'view_audit_logs', 'view_analytics', 'manage_services'],
  editor: ['manage_inventory', 'manage_categories', 'view_analytics', 'manage_services'],
  developer: ['manage_categories', 'manage_branding', 'view_analytics', 'manage_services'],
  viewer: ['view_analytics']
};

function hasSessionPermission(session: Session, permission: string): boolean {
  if (session.role === "super") return true;
  if (session.permissions && session.permissions.includes(permission)) return true;
  const defaults = DEFAULT_ROLE_PERMISSIONS[session.role] || ['view_analytics'];
  return defaults.includes(permission);
}

function requirePermission(permission: string) {
  return (req: any, res: any, next: any) => {
    const session = getSessionUser(req);
    if (!session) {
      return res.status(401).json({ error: "Session expired or unauthorized. Please authenticate again." });
    }
    
    if (!hasSessionPermission(session, permission)) {
      logActivity(session.email, session.username || "unknown", "Unauthorized API Attempt", `Blocked request to ${req.method} ${req.path} (missing '${permission}' permission)`);
      return res.status(403).json({ error: `Access denied. Your assigned role has insufficient privileges (missing '${permission}' permission).` });
    }
    
    req.user = session;
    next();
  };
}

// Authentication Handlers
app.post("/api/auth/verify-email", (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Email is required." });
  }
  const normalizedEmail = email.toLowerCase().trim();
  const admins = readJsonFile(ADMINS_FILE, DEFAULT_PRESEED_ADMINS);
  const matchedAdmin = admins.find((a: any) => a.email.toLowerCase().trim() === normalizedEmail);

  if (!matchedAdmin) {
    return res.status(403).json({ error: "Access Denied: You do not have permission to access the administrative console." });
  }

  if (matchedAdmin.disabled) {
    return res.status(403).json({ error: "Access Denied: This administrator profile has been temporarily disabled." });
  }

  res.json({ success: true });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }
  const normalizedEmail = email.toLowerCase().trim();
  const now = Date.now();

  // Brute-force rate limiting check (5 consecutive failed attempts lock account for 5 mins)
  const attempt = failedAttempts.get(normalizedEmail);
  if (attempt && attempt.count >= 5 && attempt.lockUntil > now) {
    const minLeft = Math.ceil((attempt.lockUntil - now) / 60000);
    return res.status(429).json({ error: `Too many login failures. Account locked. Try again in ${minLeft} minute(s).` });
  }

  // Load and search current administrators list
  const admins = readJsonFile(ADMINS_FILE, DEFAULT_PRESEED_ADMINS);
  const matchedAdmin = admins.find((a: any) => a.email.toLowerCase().trim() === normalizedEmail);

  if (!matchedAdmin) {
    // Record login failure
    const count = attempt ? (attempt.lockUntil > now ? attempt.count + 1 : 1) : 1;
    const lockUntil = count >= 5 ? now + 5 * 60 * 1000 : 0;
    failedAttempts.set(normalizedEmail, { count, lockUntil });
    return res.status(401).json({ error: "Invalid credentials. Unauthorized administrator account." });
  }

  if (matchedAdmin.disabled) {
    return res.status(403).json({ error: "Your administrator profile has been temporarily disabled. Contact owner." });
  }

  const isValid = verifyPassword(password, matchedAdmin.password);
  if (!isValid) {
    // Record login failure
    const count = attempt ? (attempt.lockUntil > now ? attempt.count + 1 : 1) : 1;
    const lockUntil = count >= 5 ? now + 5 * 60 * 1000 : 0;
    failedAttempts.set(normalizedEmail, { count, lockUntil });
    return res.status(401).json({ error: "Invalid credentials. Incorrect password." });
  }

  // Successful Auth: Reset brute-force counter
  failedAttempts.delete(normalizedEmail);

  // Generate secure cryptographically random session token
  const token = crypto.randomBytes(32).toString("hex");
  const session: Session = {
    userId: matchedAdmin.id,
    email: matchedAdmin.email,
    username: matchedAdmin.username,
    fullName: matchedAdmin.fullName || matchedAdmin.username,
    role: matchedAdmin.role || "admin",
    profilePic: matchedAdmin.profilePic || "",
    lastActive: now,
    permissions: matchedAdmin.permissions || []
  };
  activeSessions.set(token, session);

  logActivity(session.email, session.username, "Login succeeded", "Admin signed in securely to console");

  res.json({
    success: true,
    token,
    user: {
      id: matchedAdmin.id,
      email: matchedAdmin.email,
      username: matchedAdmin.username,
      fullName: matchedAdmin.fullName || matchedAdmin.username,
      role: matchedAdmin.role || "admin",
      profilePic: matchedAdmin.profilePic || "",
      permissions: matchedAdmin.permissions || []
    }
  });
});

app.post("/api/auth/logout", (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    const session = activeSessions.get(token);
    if (session) {
      logActivity(session.email, session.username, "Logout succeeded", "Admin signed out gracefully");
      activeSessions.delete(token);
    }
  }
  res.json({ success: true });
});

app.get("/api/auth/session", (req, res) => {
  const session = getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "No active session found or session expired." });
  }
  res.json({
    user: {
      id: session.userId,
      email: session.email,
      username: session.username,
      fullName: session.fullName,
      role: session.role,
      profilePic: session.profilePic || ""
    }
  });
});

// REST API for Products
app.get("/api/products", (req, res) => {
  const products = readJsonFile(PRODUCTS_FILE, null);
  if (products && Array.isArray(products)) {
    let modified = false;
    const processed = products.map((prod: any) => {
      if (!prod.slug) {
        let slug = prod.name
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, '')
          .trim()
          .replace(/\s+/g, '-')
          .replace(/-+/g, '-');
        if (!slug) slug = 'product';
        
        let uniqueSlug = slug;
        let counter = 1;
        while (products.some((p: any) => p.slug === uniqueSlug && p.id !== prod.id)) {
          uniqueSlug = `${slug}-${counter}`;
          counter++;
        }
        prod.slug = uniqueSlug;
        prod.oldSlugs = prod.oldSlugs || [];
        modified = true;
      }
      if (!prod.oldSlugs) {
        prod.oldSlugs = [];
        modified = true;
      }
      return prod;
    });
    if (modified) {
      writeJsonFile(PRODUCTS_FILE, processed);
    }
    res.json({ products: processed });
  } else {
    res.json({ products });
  }
});

app.post("/api/products", requirePermission("manage_inventory"), (req: any, res) => {
  const { products } = req.body;
  if (!Array.isArray(products)) {
    return res.status(400).json({ error: "Invalid products format. Must be an array." });
  }

  const processed = products.map((prod: any) => {
    if (!prod.slug) {
      let slug = prod.name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
      if (!slug) slug = 'product';
      
      let uniqueSlug = slug;
      let counter = 1;
      while (products.some((p: any) => p.slug === uniqueSlug && p.id !== prod.id)) {
        uniqueSlug = `${slug}-${counter}`;
        counter++;
      }
      prod.slug = uniqueSlug;
    }
    prod.oldSlugs = prod.oldSlugs || [];
    return prod;
  });

  writeJsonFile(PRODUCTS_FILE, processed);
  logActivity(req.user.email, req.user.username, "Catalog updated", `Modified catalog products collection (total items: ${processed.length})`);
  res.json({ success: true, products: processed });
});

// REST API for Categories
app.get("/api/categories", (req, res) => {
  const categories = readJsonFile(CATEGORIES_FILE, null);
  res.json({ categories });
});

app.post("/api/categories", requirePermission("manage_categories"), (req: any, res) => {
  const { categories } = req.body;
  if (!Array.isArray(categories)) {
    return res.status(400).json({ error: "Invalid categories format. Must be an array." });
  }
  writeJsonFile(CATEGORIES_FILE, categories);
  logActivity(req.user.email, req.user.username, "Categories updated", `Modified registered product categories list (total categories: ${categories.length})`);
  res.json({ success: true });
});

// REST API for Projects
app.get("/api/projects", (req, res) => {
  const projects = readJsonFile(PROJECTS_FILE, []);
  res.json({ projects });
});

app.post("/api/projects", requirePermission("manage_inventory"), (req: any, res) => {
  const { projects } = req.body;
  if (!Array.isArray(projects)) {
    return res.status(400).json({ error: "Invalid projects format. Must be an array." });
  }
  writeJsonFile(PROJECTS_FILE, projects);
  logActivity(req.user.email, req.user.username, "Projects updated", `Modified completed projects collection (total items: ${projects.length})`);
  res.json({ success: true, projects });
});

// REST API for Branding Settings
app.get("/api/settings", (req, res) => {
  const settings = readJsonFile(SETTINGS_FILE, null);
  res.json({ settings });
});

app.post("/api/settings", requirePermission("manage_branding"), (req: any, res) => {
  const settings = req.body;
  writeJsonFile(SETTINGS_FILE, settings);
  logActivity(req.user.email, req.user.username, "Branding updated", "Modified layout logo, styling presets, or custom copy texts");
  res.json({ success: true });
});

// REST API for Brands
app.get("/api/brands", (req, res) => {
  const brands = readJsonFile(BRANDS_FILE, DEFAULT_BRANDS);
  res.json({ brands });
});

app.post("/api/brands", requirePermission("manage_branding"), (req: any, res) => {
  const { brands } = req.body;
  if (!Array.isArray(brands)) {
    return res.status(400).json({ error: "Invalid brands format. Must be an array." });
  }
  writeJsonFile(BRANDS_FILE, brands);
  logActivity(req.user.email, req.user.username, "Brands updated", `Modified brand partners list (total brands: ${brands.length})`);
  res.json({ success: true, brands });
});

// REST API for Contact Services
app.get("/api/services", (req, res) => {
  const services = readJsonFile(SERVICES_FILE, DEFAULT_SERVICES);
  res.json({ services });
});

app.post("/api/services", (req: any, res: any) => {
  const session = getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Session expired or unauthorized. Please authenticate again." });
  }
  if (!hasSessionPermission(session, "manage_branding") && !hasSessionPermission(session, "manage_services")) {
    logActivity(session.email, session.username || "unknown", "Unauthorized API Attempt", `Blocked request to POST /api/services`);
    return res.status(403).json({ error: "Access denied. Your assigned role has insufficient privileges (requires 'manage_services' or 'manage_branding' permission)." });
  }
  req.user = session;

  const { services } = req.body;
  if (!Array.isArray(services)) {
    return res.status(400).json({ error: "Invalid services format. Must be an array." });
  }
  writeJsonFile(SERVICES_FILE, services);
  logActivity(req.user.email, req.user.username, "Services updated", `Modified dynamic contact page services list (total services: ${services.length})`);
  res.json({ success: true, services });
});

// GET all inquiries (authorized operators only)
app.get("/api/inquiries", (req: any, res: any) => {
  const session = getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Session expired or unauthorized. Please authenticate again." });
  }
  // Let anyone who has view_analytics or manage_services or manage_branding read inquiries
  const hasAccess = hasSessionPermission(session, "view_analytics") || 
                    hasSessionPermission(session, "manage_services") || 
                    hasSessionPermission(session, "manage_branding") ||
                    hasSessionPermission(session, "manage_access");
                    
  if (!hasAccess) {
    return res.status(403).json({ error: "Access denied. Insufficient privileges to view customer inquiries." });
  }

  const inquiries = readJsonFile(INQUIRIES_FILE, []);
  res.json({ inquiries });
});

// POST a new customer booking inquiry (Public)
app.post("/api/inquiries", (req: any, res: any) => {
  const { name, email, phone, requirements, location, serviceId, serviceTitle } = req.body;
  if (!name || !email || !phone) {
    return res.status(400).json({ error: "Name, email, and phone are required fields." });
  }

  const inquiries = readJsonFile(INQUIRIES_FILE, []);
  const newInquiry = {
    id: `inq-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    serviceId: serviceId || 'general',
    serviceTitle: serviceTitle || 'General Support',
    name: name.trim(),
    email: email.trim(),
    phone: phone.trim(),
    requirements: (requirements || '').trim(),
    location: (location || '').trim(),
    date: new Date().toISOString(),
    status: 'new' // 'new' | 'contacted' | 'resolved'
  };

  inquiries.unshift(newInquiry); // Add to the top of list
  writeJsonFile(INQUIRIES_FILE, inquiries);

  // Log to audit trails
  logActivity(newInquiry.email, newInquiry.name, "Booking Inquiry Submitted", `Submitted inquiry for service: ${newInquiry.serviceTitle}`);

  res.json({ success: true, inquiry: newInquiry });
});

// PUT to update inquiry status (authorized operators only)
app.put("/api/inquiries/:id", (req: any, res: any) => {
  const session = getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Session expired or unauthorized." });
  }
  
  const hasAccess = hasSessionPermission(session, "manage_services") || 
                    hasSessionPermission(session, "manage_branding") ||
                    hasSessionPermission(session, "manage_access");
                    
  if (!hasAccess) {
    return res.status(403).json({ error: "Access denied. Insufficient privileges to update inquiries." });
  }

  const { id } = req.params;
  const { status } = req.body; // 'new' | 'contacted' | 'resolved'

  if (!status || !['new', 'contacted', 'resolved'].includes(status)) {
    return res.status(400).json({ error: "Invalid status value." });
  }

  const inquiries = readJsonFile(INQUIRIES_FILE, []);
  const index = inquiries.findIndex((i: any) => i.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "Inquiry not found." });
  }

  inquiries[index].status = status;
  writeJsonFile(INQUIRIES_FILE, inquiries);

  logActivity(session.email, session.username || "unknown", "Inquiry Updated", `Updated status of inquiry ${id} to '${status}'`);

  res.json({ success: true, inquiry: inquiries[index] });
});

// DELETE an inquiry (authorized operators only)
app.delete("/api/inquiries/:id", (req: any, res: any) => {
  const session = getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Session expired or unauthorized." });
  }

  const hasAccess = hasSessionPermission(session, "manage_services") || 
                    hasSessionPermission(session, "manage_branding") ||
                    hasSessionPermission(session, "manage_access");

  if (!hasAccess) {
    return res.status(403).json({ error: "Access denied. Insufficient privileges to delete inquiries." });
  }

  const { id } = req.params;
  const inquiries = readJsonFile(INQUIRIES_FILE, []);
  const filtered = inquiries.filter((i: any) => i.id !== id);

  if (inquiries.length === filtered.length) {
    return res.status(404).json({ error: "Inquiry not found." });
  }

  writeJsonFile(INQUIRIES_FILE, filtered);
  logActivity(session.email, session.username || "unknown", "Inquiry Deleted", `Deleted customer inquiry ${id}`);

  res.json({ success: true });
});

// SEO Dynamic Sitemap
app.get("/sitemap.xml", (req, res) => {
  res.header("Content-Type", "application/xml");
  const products = readJsonFile(PRODUCTS_FILE, []);
  const categoriesFileContent = readJsonFile(CATEGORIES_FILE, []);
  const categories = categoriesFileContent && categoriesFileContent.length > 0 ? categoriesFileContent : DEFAULT_CATEGORIES;
  const projects = readJsonFile(PROJECTS_FILE, []);
  const brands = readJsonFile(BRANDS_FILE, DEFAULT_BRANDS);
  
  const host = req.get('host') || 'localhost:3000';
  const protocol = req.secure ? 'https' : 'http';
  // Use development URL if available on server, or generic
  const baseUrl = `${protocol}://${host}`;

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
  
  // Static pages
  const staticPages = ['', '/projects', '/admin', '/contact'];
  staticPages.forEach(path => {
    xml += `  <url>\n    <loc>${baseUrl}${path}</loc>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
  });

  // Dynamic products
  products.forEach((p: any) => {
    const slug = p.slug || p.id;
    xml += `  <url>\n    <loc>${baseUrl}/product/${slug}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>\n`;
  });

  // Dynamic categories and subcategories
  categories.forEach((cat: any) => {
    const isObj = typeof cat === 'object' && cat !== null;
    const name = isObj ? cat.name : cat;
    const slug = isObj ? (cat.slug || name.toLowerCase().replace(/\s+/g, '-')) : name.toLowerCase().replace(/\s+/g, '-');
    
    // Primary Category URL
    xml += `  <url>\n    <loc>${baseUrl}/category/${slug}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
    
    // Subcategories under this category
    if (isObj && Array.isArray(cat.subcategories)) {
      cat.subcategories.forEach((sub: string) => {
        const subSlug = sub.toLowerCase().replace(/\s+/g, '-');
        xml += `  <url>\n    <loc>${baseUrl}/category/${slug}?subcategory=${subSlug}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n`;
      });
    }
  });

  // Dynamic brands
  brands.forEach((b: any) => {
    if (b.status !== 'disabled') {
      xml += `  <url>\n    <loc>${baseUrl}/brand/${b.slug || b.id}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
    }
  });

  xml += `</urlset>`;
  res.send(xml);
});

// SEO Dynamic Robots.txt
app.get("/robots.txt", (req, res) => {
  res.header("Content-Type", "text/plain");
  const host = req.get('host') || 'localhost:3000';
  const protocol = req.secure ? 'https' : 'http';
  res.send(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${protocol}://${host}/sitemap.xml\n`);
});

// REST API for Admin Accounts (restricted to 'super' admin role only)
app.get("/api/admins", requirePermission("manage_access"), (req, res) => {
  const admins = readJsonFile(ADMINS_FILE, DEFAULT_PRESEED_ADMINS);
  res.json({ admins });
});

app.post("/api/admins", requirePermission("manage_access"), (req: any, res) => {
  const { admins } = req.body;
  if (!Array.isArray(admins)) {
    return res.status(400).json({ error: "Invalid admins format. Must be an array." });
  }

  // Auto-hash passwords for newly created or modified accounts if stored plain
  const processedAdmins = admins.map((adm: any) => {
    const updated = { ...adm };
    if (updated.password && !isSha256(updated.password)) {
      updated.password = hashPassword(updated.password);
    }
    return updated;
  });

  writeJsonFile(ADMINS_FILE, processedAdmins);
  logActivity(req.user.email, req.user.username, "User directory synchronized", `Configured administrators directory details (total users: ${processedAdmins.length})`);
  res.json({ success: true, admins: processedAdmins });
});

// REST API for Audit Logs (restricted to 'super' and 'admin' roles)
app.get("/api/audit-logs", requirePermission("view_audit_logs"), (req, res) => {
  const logs = readJsonFile(AUDIT_LOGS_FILE, []);
  res.json({ logs });
});

// Write dynamic audit log from frontend (requires authenticated session)
app.post("/api/audit-logs", (req, res) => {
  const session = getSessionUser(req);
  if (!session) {
    return res.status(401).json({ error: "Session expired or unauthorized." });
  }
  const { action, details } = req.body;
  logActivity(session.email, session.username || "unknown", action || "Frontend Event", details || "");
  res.json({ success: true });
});

// Initialize GoogleGenAI client lazily to avoid crashing on startup if key is missing
let aiClient: GoogleGenAI | null = null;

function getGeminiClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not defined in Settings > Secrets.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// Local fallback heuristic generator in case Gemini API is down, experiencing high demand (503), or key is missing
function generateLocalHighlights(info: string, productName: string, productBrand: string, productCategory: string): string[] {
  const highlights: string[] = [];

  // Parse lines or split by sentence boundaries
  const rawParts = info
    .split(/[.\n!?;]+/)
    .map(p => p.trim())
    .filter(p => p.length > 0);

  // Clean the parts to extract high-quality concise bullet points
  const cleanedParts = rawParts.map(part => {
    return part
      .replace(/^[\s\-\*•\+▸✓▪]*\d*\.?\s*/, '') // Remove bullet points, numbers, etc.
      .replace(/^Highlight\s*\d*:\s*/i, '') // Remove highlight labels
      .trim();
  }).filter(p => p.length >= 15 && p.length <= 150);

  // Keep unique bullet points
  const uniqueParts = Array.from(new Set(cleanedParts));

  // Take the top 3-4 cleaned sentences
  uniqueParts.slice(0, 4).forEach(part => {
    const capitalized = part.charAt(0).toUpperCase() + part.slice(1);
    highlights.push(capitalized);
  });

  const name = productName || "this product";
  const brand = productBrand ? `from ${productBrand}` : "crafted with premium materials";
  const category = productCategory ? productCategory.toLowerCase() : "equipment";

  const templates = [
    `High-performance ${category} designed to meet professional standards and demands.`,
    `Premium construction ${brand} engineered for optimal durability and longevity.`,
    `Ergonomically optimized design of the ${name} ensures exceptional comfort and utility.`,
    `Engineered to deliver clear, outstanding results with meticulous attention to detail.`
  ];

  while (highlights.length < 3 && templates.length > 0) {
    const fallback = templates.shift()!;
    if (!highlights.some(h => h.toLowerCase().includes(fallback.slice(0, 10).toLowerCase()))) {
      highlights.push(fallback);
    }
  }

  return highlights.slice(0, 5);
}

// API endpoint for AI Highlights generation
app.post("/api/gemini/generate-highlights", async (req, res) => {
  const { info, productName, productBrand, productCategory } = req.body;
  if (!info || typeof info !== "string" || !info.trim()) {
    return res.status(400).json({ error: "No product info provided for highlight extraction." });
  }

  // 1. First, attempt to generate highlights using the Gemini API
  try {
    const ai = getGeminiClient();

    const prompt = `Analyze the following raw product details or promotional information and automatically detect and build 3 to 5 beautiful, structured, concise, and high-impact key highlight bullet points (without bullet prefixes like "- " or "* ").
Each point must be catchy, professional, and emphasize design, quality, technical parameters, or utility (e.g. "Equipped with advanced 40mm Bio-Cellulose transducer units for ultra-low distortion", "Constructed using sustainable solid Walnut treated with natural oils", "Up to 35 hours of high-fidelity wireless listening on a single charge").

Context details:
Name: ${productName || "Unnamed Model"}
Brand: ${productBrand || "N/A"}
Category: ${productCategory || "N/A"}

Provided Info:
${info}
`;

    // Try primary model (gemini-3.5-flash)
    let text = "";
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "You are an expert product researcher and marketing copywriter specializing in premium acoustic equipment, studio gear, high-end electronics, and sustainable office workspace ergonomics.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.STRING
            },
            description: "A list of 3 to 5 key product highlights, polished, grammatically impeccable, and completely free of list characters prefixes."
          }
        }
      });
      text = response.text || "";
    } catch (primaryErr: any) {
      console.warn("Primary gemini-3.5-flash failed or experienced high demand. Retrying with gemini-3.1-flash-lite...", primaryErr.message);
      
      // Try secondary backup model (gemini-3.1-flash-lite)
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: prompt,
        config: {
          systemInstruction: "You are an expert product researcher and marketing copywriter specializing in premium acoustic equipment, studio gear, high-end electronics, and sustainable office workspace ergonomics.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.STRING
            },
            description: "A list of 3 to 5 key product highlights, polished, grammatically impeccable, and completely free of list characters prefixes."
          }
        }
      });
      text = response.text || "";
    }

    if (!text) {
      throw new Error("Empty response received from the Gemini API.");
    }

    const highlights = JSON.parse(text);
    if (!Array.isArray(highlights) || highlights.length === 0) {
      throw new Error("Invalid format or empty array returned by Gemini.");
    }

    return res.json({ highlights });
  } catch (apiError: any) {
    // 2. If all Gemini model attempts fail (e.g. 503, invalid keys, etc.), use the local heuristic fallback
    console.warn("Gemini AI API unavailable. Falling back to local heuristics generator:", apiError.message || apiError);
    try {
      const localHighlights = generateLocalHighlights(info, productName || "", productBrand || "", productCategory || "");
      return res.json({ highlights: localHighlights });
    } catch (fallbackError: any) {
      console.error("Local fallback generator failed:", fallbackError);
      return res.status(500).json({ error: "Failed to generate highlights. Please check input content and try again." });
    }
  }
});

// Helper to inject Google Search Console Site Verification Meta Tag dynamically
function injectGoogleVerification(html: string): string {
  try {
    const settings = readJsonFile(SETTINGS_FILE, null);
    const googleVerification = settings?.customTexts?.googleSiteVerification || settings?.googleSiteVerification || "";
    if (googleVerification) {
      if (!html.includes('name="google-site-verification"')) {
        let code = googleVerification;
        if (googleVerification.includes('content="')) {
          const match = googleVerification.match(/content="([^"]+)"/);
          if (match) code = match[1];
        } else if (googleVerification.includes('google-site-verification=')) {
          code = googleVerification.replace('google-site-verification=', '');
        }
        code = code.trim();
        html = html.replace('</head>', `  <meta name="google-site-verification" content="${code}" />\n  </head>`);
      }
    }
  } catch (err) {
    console.error("Error injecting google verification tag:", err);
  }
  return html;
}

// Dynamic Google Search Console HTML File verification route
app.get("/google:code.html", (req, res) => {
  const code = req.params.code;
  res.type("text/html");
  res.send(`google-site-verification: google${code}.html`);
});

// Serve root "/" with Google Site Verification injection
app.get("/", async (req, res, next) => {
  try {
    const isProd = process.env.NODE_ENV === "production";
    const indexPath = isProd 
      ? path.join(process.cwd(), "dist", "index.html")
      : path.join(process.cwd(), "index.html");
      
    if (fs.existsSync(indexPath)) {
      let html = fs.readFileSync(indexPath, "utf-8");
      if (!isProd && viteInstance) {
        html = await viteInstance.transformIndexHtml(req.originalUrl || req.url, html);
      }
      html = injectGoogleVerification(html);
      res.setHeader("Content-Type", "text/html");
      return res.send(html);
    }
  } catch (err) {
    console.error("Error serving root / with verification:", err);
  }
  next();
});

// Redirect /admin and /admin/ to /?admin=true so the client-side SPA route listener handles it automatically
app.get(["/admin", "/admin/"], (req, res) => {
  res.redirect("/?admin=true");
});

// Global reference for Vite server to support dynamic index.html transforms in development mode
let viteInstance: any = null;

// Dynamic route handler for SEO-friendly product pages
app.get("/product/:slug", async (req, res) => {
  const slugParam = req.params.slug;
  const products = readJsonFile(PRODUCTS_FILE, []);
  
  if (!Array.isArray(products)) {
    return res.redirect("/");
  }
  
  // Find product by current slug
  let product = products.find((p: any) => p.slug === slugParam);
  
  // If not found, look up old slugs for 301 Redirect
  if (!product) {
    const redirectProduct = products.find((p: any) => 
      Array.isArray(p.oldSlugs) && p.oldSlugs.includes(slugParam)
    );
    if (redirectProduct && redirectProduct.slug) {
      logActivity("System", "Router", "301 Redirect", `Redirected old slug '${slugParam}' to new slug '${redirectProduct.slug}'`);
      return res.redirect(301, `/product/${redirectProduct.slug}`);
    }
  }

  // Inject SEO metadata
  try {
    const isProd = process.env.NODE_ENV === "production";
    const indexPath = isProd 
      ? path.join(process.cwd(), "dist", "index.html")
      : path.join(process.cwd(), "index.html");
      
    if (!fs.existsSync(indexPath)) {
      return res.redirect("/");
    }
    
    let html = fs.readFileSync(indexPath, "utf-8");
    
    // Transform with Vite if in dev mode and viteInstance is initialized
    if (!isProd && viteInstance) {
      html = await viteInstance.transformIndexHtml(req.originalUrl || req.url, html);
    }
    
    const title = product 
      ? `${product.brand} ${product.name} - Melody & Co.`
      : "Melody & Co. - Premium Equipment Showcase";
    const description = product 
      ? (product.shortDescription || `Buy ${product.brand} ${product.name} on Melody & Co.`)
      : "Discover studio-grade acoustics, audio systems, and ergonomic workspace accessories.";
    
    // Fall back to the saved custom branding logo for the homepage or generic sharing links
    const settings = readJsonFile(SETTINGS_FILE, null);
    const customLogo = settings?.customLogo || '';
    
    const imageUrl = product && Array.isArray(product.images) && product.images.length > 0
      ? product.images[0]
      : (customLogo || 'https://images.unsplash.com/photo-1593642532842-98d0fd5ebc1a?q=80&w=1200&auto=format&fit=crop');
    
    const canonicalUrl = `https://${req.get('host') || 'melody-co-catalog.ai.studio'}/product/${product?.slug || ''}`;

    // Replace Title
    html = html.replace(/<title>.*?<\/title>/g, `<title>${title}</title>`);
    
    // Replace meta description
    if (html.includes('name="description"')) {
      html = html.replace(/<meta name="description" content=".*?"\s*\/?>/g, `<meta name="description" content="${description}" />`);
    } else {
      html = html.replace('</head>', `  <meta name="description" content="${description}" />\n  </head>`);
    }

    // Replace Open Graph / Facebook Meta
    html = html.replace(/<meta property="og:title" content=".*?"\s*\/?>/g, `<meta property="og:title" content="${title}" />`);
    html = html.replace(/<meta property="og:description" content=".*?"\s*\/?>/g, `<meta property="og:description" content="${description}" />`);
    html = html.replace(/<meta property="og:image" content=".*?"\s*\/?>/g, `<meta property="og:image" content="${imageUrl}" />`);
    
    // Replace Twitter Meta
    html = html.replace(/<meta property="twitter:title" content=".*?"\s*\/?>/g, `<meta property="twitter:title" content="${title}" />`);
    html = html.replace(/<meta property="twitter:description" content=".*?"\s*\/?>/g, `<meta property="twitter:description" content="${description}" />`);
    html = html.replace(/<meta property="twitter:image" content=".*?"\s*\/?>/g, `<meta property="twitter:image" content="${imageUrl}" />`);
    
    // Inject canonical tag
    html = html.replace('</head>', `  <link rel="canonical" href="${canonicalUrl}" />\n  </head>`);

    // Inject Google Site Verification if configured
    html = injectGoogleVerification(html);

    res.setHeader("Content-Type", "text/html");
    return res.send(html);
  } catch (err) {
    console.error("SEO Injector error:", err);
    return res.redirect("/");
  }
});

// Vite middleware setup
async function setupVite() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    viteInstance = vite;
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path.includes('.') && !req.path.endsWith('.html')) {
        return next();
      }
      try {
        const indexPath = path.join(distPath, 'index.html');
        if (fs.existsSync(indexPath)) {
          let html = fs.readFileSync(indexPath, 'utf-8');
          html = injectGoogleVerification(html);
          res.setHeader("Content-Type", "text/html");
          return res.send(html);
        }
      } catch (err) {
        console.error("Error in production wildcard route fallback:", err);
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

setupVite();
