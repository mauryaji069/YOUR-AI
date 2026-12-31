/**
 * Security policy helpers for Your AI:
 * - Immutable public attribution and developer identity lock
 * - Detection of client/API attempts to overwrite protected identity or role fields
 * - Strict external URL allowlist for YouTube caption track fetches (SSRF protection)
 * - Bounded in-memory security event ring buffer for owner-only audit inspection
 */

export const LOCKED_APP_ATTRIBUTION = Object.freeze({
  appName: 'Your AI',
  modelName: 'Your AI Nova',
  developer: 'Anand Kumar Maurya',
  attributionLine: 'Developed by Anand Kumar Maurya',
});

export const LOCKED_OFFICIAL_WELCOME = Object.freeze({
  heading: 'Hello! I am Your AI.',
  subtitle: 'Developed by Anand Kumar Maurya. How can I help you today?',
  tagline: 'Intelligence Beyond Limits.',
});

const PROTECTED_IDENTITY_FIELDS = new Set([
  'developer',
  'developerName',
  'creator',
  'creatorName',
  'owner',
  'ownerEmail',
  'appName',
  'modelName',
  'publicModelName',
  'attribution',
  'attributionLine',
  'role',
  'roles',
  'isAdmin',
  'admin',
  'permissions',
  'isOwner',
]);

const MAX_TAMPER_SCAN_DEPTH = 4;

/**
 * Recursively scans a JSON request body for attempts to set or overwrite
 * immutable developer/model/app identity or privilege fields.
 */
export function detectIdentityTamperFields(
  payload: unknown,
  options?: { allowFieldNames?: string[]; maxDepth?: number }
): string[] {
  const allow = new Set((options?.allowFieldNames || []).map((k) => k.trim()));
  const maxDepth = options?.maxDepth ?? MAX_TAMPER_SCAN_DEPTH;
  const flagged = new Set<string>();

  const visit = (node: unknown, depth: number, prefix: string) => {
    if (!node || typeof node !== 'object' || depth > maxDepth) return;
    if (Array.isArray(node)) {
      for (let i = 0; i < Math.min(node.length, 25); i++) {
        visit(node[i], depth + 1, `${prefix}[${i}]`);
      }
      return;
    }
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      const fullPath = prefix ? `${prefix}.${key}` : key;
      if (PROTECTED_IDENTITY_FIELDS.has(key) && !allow.has(key)) {
        flagged.add(fullPath);
      }
      if (value && typeof value === 'object') {
        visit(value, depth + 1, fullPath);
      }
    }
  };

  visit(payload, 0, '');
  return Array.from(flagged);
}

/**
 * Checks whether a hostname is a private, loopback, link-local, or local-only address.
 */
function isPrivateOrLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase().trim().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  if (h === '::1' || h === '0:0:0:0:0:0:0:1' || h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) {
    return true;
  }
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

const ALLOWED_CAPTION_HOST_SUFFIXES = [
  'youtube.com',
  'googlevideo.com',
];

/**
 * Strictly validates external YouTube caption track URLs before server-side fetch.
 * Blocks non-HTTPS protocols, credentials in URL, private/loopback hosts, and non-YouTube domains.
 */
export function isSafeExternalCaptionUrl(rawUrl: unknown): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 4096) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  if (parsed.port && parsed.port !== '443') return false;

  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrLocalHost(host)) return false;

  return ALLOWED_CAPTION_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`)
  );
}

export type SecurityEventType =
  | 'admin_access_denied'
  | 'identity_tamper_attempt'
  | 'owner_confirm_missing'
  | 'admin_policy_updated'
  | 'developer_profile_updated'
  | 'developer_photo_updated'
  | 'developer_photo_deleted'
  | 'unsafe_caption_url_blocked';

export interface SecurityEventRecord {
  id: string;
  type: SecurityEventType;
  actor: string;
  route: string;
  detail: string;
  createdAt: string;
}

export const OWNER_CONFIRM_HEADER = 'x-owner-confirm';
export const OWNER_CONFIRM_VALUE = 'owner-approved';

/**
 * Verifies the explicit owner confirmation header required for sensitive identity mutations.
 */
export function hasOwnerConfirmationHeader(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  return value.trim().toLowerCase() === OWNER_CONFIRM_VALUE;
}

/**
 * Appends a security event record to a bounded ring buffer (newest first).
 */
export function appendSecurityEvent(
  events: SecurityEventRecord[],
  entry: Omit<SecurityEventRecord, 'id' | 'createdAt'> & { id?: string; createdAt?: string },
  maxItems = 100
): SecurityEventRecord[] {
  const safeDetail = String(entry.detail || '').slice(0, 240);
  const safeActor = String(entry.actor || 'anonymous').slice(0, 120);
  const safeRoute = String(entry.route || '/').slice(0, 120);
  const record: SecurityEventRecord = {
    id: entry.id || `sec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    type: entry.type,
    actor: safeActor,
    route: safeRoute,
    detail: safeDetail,
    createdAt: entry.createdAt || new Date().toISOString(),
  };
  return [record, ...events].slice(0, Math.max(1, maxItems));
}
