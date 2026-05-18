/**
 * adService.js
 * Active Directory (LDAP) Integration — DISABLED BY DEFAULT
 *
 * ┌─────────────────────────────────────────────────────────┐
 * │  FEATURE FLAG: AD_ENABLED=false (default)               │
 * │  Set AD_ENABLED=true in production after                │
 * │  configuring all AD env vars below.                     │
 * └─────────────────────────────────────────────────────────┘
 *
 * Required npm package (install when enabling):
 *   npm install ldapjs
 *
 * Required env vars (set when AD_ENABLED=true):
 *   AD_ENABLED=true
 *   AD_URL=ldap://your-domain-controller.company.com:389
 *      (use ldaps://... port 636 for secure LDAP)
 *   AD_BASE_DN=DC=company,DC=com
 *   AD_BIND_USER=CN=svc-helpdesk,OU=Service Accounts,DC=company,DC=com
 *   AD_BIND_PASSWORD=your-service-account-password
 *   AD_DOMAIN=company.com
 *   AD_USER_OU=OU=Users,DC=company,DC=com   (optional, narrows search)
 *
 * What this enables:
 *   - Search AD users by name/email from the Roster "Add Member" form
 *   - Auto-populate name, email, department from AD when adding roster members
 *   - (Future) Validate login credentials against AD instead of hardcoded users
 */

const AD_ENABLED     = process.env.AD_ENABLED === 'true';
const AD_URL         = process.env.AD_URL           || '';
const AD_BASE_DN     = process.env.AD_BASE_DN        || '';
const AD_BIND_USER   = process.env.AD_BIND_USER      || '';
const AD_BIND_PASS   = process.env.AD_BIND_PASSWORD  || '';
const AD_USER_OU     = process.env.AD_USER_OU        || AD_BASE_DN;

/* ── Feature flag check ──────────────────────────────────── */
export function isAdEnabled() {
    return AD_ENABLED;
}

/**
 * Search Active Directory for users matching a name or email query.
 * Returns a list of user objects for the Roster autocomplete.
 *
 * @param {string} query - Partial name or email to search
 * @param {number} limit - Max results (default 10)
 * @returns {{ enabled: boolean, users: Array }}
 */
export async function searchAdUsers(query, limit = 10) {
    if (!AD_ENABLED) {
        return { enabled: false, users: [], message: 'AD integration is disabled. Set AD_ENABLED=true to enable.' };
    }

    if (!query || query.trim().length < 2) {
        return { enabled: true, users: [] };
    }

    /*
     * ── UNCOMMENT WHEN ENABLING AD ─────────────────────────
     *
     * import ldap from 'ldapjs';
     *
     * return new Promise((resolve, reject) => {
     *     const client = ldap.createClient({ url: AD_URL, timeout: 5000, connectTimeout: 5000 });
     *
     *     client.on('error', (err) => {
     *         console.error('[AD] Connection error:', err.message);
     *         resolve({ enabled: true, users: [], error: 'AD connection failed' });
     *     });
     *
     *     // Bind with service account
     *     client.bind(AD_BIND_USER, AD_BIND_PASS, (err) => {
     *         if (err) {
     *             console.error('[AD] Bind error:', err.message);
     *             client.destroy();
     *             return resolve({ enabled: true, users: [], error: 'AD bind failed' });
     *         }
     *
     *         const escaped = query.replace(/[*()\\\x00]/g, '\\$&');
     *         const filter  = `(&(objectClass=person)(objectCategory=user)` +
     *                          `(!(userAccountControl:1.2.840.113556.1.4.803:=2))` +  // exclude disabled
     *                          `(|(displayName=*${escaped}*)(sAMAccountName=*${escaped}*)(mail=*${escaped}*)))`;
     *
     *         const opts = {
     *             filter,
     *             scope: 'sub',
     *             attributes: ['displayName','sAMAccountName','mail','department','title','telephoneNumber'],
     *             sizeLimit: limit,
     *         };
     *
     *         const users = [];
     *         client.search(AD_USER_OU, opts, (err, res) => {
     *             if (err) {
     *                 client.destroy();
     *                 return resolve({ enabled: true, users: [], error: err.message });
     *             }
     *
     *             res.on('searchEntry', (entry) => {
     *                 const obj = entry.object;
     *                 users.push({
     *                     displayName:    obj.displayName    || '',
     *                     username:       obj.sAMAccountName || '',
     *                     email:          obj.mail           || '',
     *                     department:     obj.department     || '',
     *                     title:          obj.title          || '',
     *                     phone:          obj.telephoneNumber|| '',
     *                 });
     *             });
     *             res.on('error',  (e) => { client.destroy(); resolve({ enabled: true, users, error: e.message }); });
     *             res.on('end',    ()  => { client.unbind(); resolve({ enabled: true, users }); });
     *         });
     *     });
     * });
     *
     * ──────────────────────────────────────────────────────
     */

    // Stub return when AD_ENABLED=true but package not yet installed
    console.warn('[AD] AD_ENABLED=true but ldapjs not installed. Run: npm install ldapjs');
    return { enabled: true, users: [], error: 'ldapjs package not installed. Run npm install ldapjs' };
}

/**
 * Validate a user's AD credentials (for future AD login support).
 * Currently unused — auth uses hardcoded users or SAML.
 *
 * @param {string} username - sAMAccountName or UPN (user@domain.com)
 * @param {string} password
 * @returns {{ valid: boolean, user?: object, error?: string }}
 */
export async function validateAdCredentials(username, password) {
    if (!AD_ENABLED) {
        return { valid: false, error: 'AD authentication is disabled' };
    }

    /*
     * ── UNCOMMENT WHEN ENABLING AD AUTH ────────────────────
     *
     * import ldap from 'ldapjs';
     *
     * const upn = username.includes('@') ? username : `${username}@${process.env.AD_DOMAIN}`;
     * return new Promise((resolve) => {
     *     const client = ldap.createClient({ url: AD_URL, timeout: 5000 });
     *     client.on('error', (err) => resolve({ valid: false, error: err.message }));
     *     client.bind(upn, password, (err) => {
     *         if (err) { client.destroy(); return resolve({ valid: false, error: 'Invalid credentials' }); }
     *         // Get user details after successful bind
     *         // ... (similar to searchAdUsers)
     *         client.unbind();
     *         resolve({ valid: true, user: { username, email: upn } });
     *     });
     * });
     *
     * ──────────────────────────────────────────────────────
     */

    return { valid: false, error: 'AD credential validation not yet implemented' };
}

console.log(`[Auth] AD Integration: ${AD_ENABLED ? '✅ ENABLED' : '🔒 DISABLED (set AD_ENABLED=true to enable)'}`);
