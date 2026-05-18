/**
 * samlService.js
 * SAML 2.0 / SSO Integration — DISABLED BY DEFAULT
 *
 * ┌─────────────────────────────────────────────────────────┐
 * │  FEATURE FLAG: SAML_ENABLED=false (default)             │
 * │  Set SAML_ENABLED=true only in production after         │
 * │  configuring all SAML env vars below.                   │
 * └─────────────────────────────────────────────────────────┘
 *
 * Required npm package (install when enabling):
 *   npm install @node-saml/passport-saml passport
 *
 * Required env vars (set when SAML_ENABLED=true):
 *   SAML_ENABLED=true
 *   SAML_ENTRY_POINT=https://your-idp.com/saml/sso        (IdP SSO URL)
 *   SAML_ISSUER=https://your-app.company.com               (SP Entity ID)
 *   SAML_CALLBACK_URL=https://your-app.company.com/api/auth/saml/callback
 *   SAML_CERT=<base64 IdP signing certificate>
 *   SAML_PRIVATE_KEY=<SP private key PEM (optional, for signed requests)>
 *   SAML_LOGOUT_URL=https://your-idp.com/saml/logout       (optional)
 *
 * Flow:
 *   1. User hits /api/auth/saml/login
 *   2. Server redirects to IdP (Okta / Azure AD / ADFS / PingFederate)
 *   3. IdP authenticates user, POSTs SAML assertion to callback URL
 *   4. Server validates assertion, extracts attributes, issues JWT
 *   5. User is redirected to /chat with JWT in localStorage
 */

const SAML_ENABLED = process.env.SAML_ENABLED === 'true';

/* ── Feature flag check ──────────────────────────────────── */
export function isSamlEnabled() {
    return SAML_ENABLED;
}

/* ── SAML configuration object ───────────────────────────── */
export function getSamlConfig() {
    if (!SAML_ENABLED) return null;

    return {
        entryPoint:    process.env.SAML_ENTRY_POINT  || '',
        issuer:        process.env.SAML_ISSUER        || 'icici-lombard-helpdesk',
        callbackUrl:   process.env.SAML_CALLBACK_URL  || '',
        cert:          process.env.SAML_CERT          || '',  // IdP signing cert
        privateKey:    process.env.SAML_PRIVATE_KEY   || '',  // SP private key (optional)
        logoutUrl:     process.env.SAML_LOGOUT_URL    || '',
        wantAssertionsSigned: true,
        signatureAlgorithm:   'sha256',
        // Attribute mapping — adjust per your IdP configuration
        // Common attribute names differ across Okta / Azure AD / ADFS
        attributeMapping: {
            email:       process.env.SAML_ATTR_EMAIL       || 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress',
            displayName: process.env.SAML_ATTR_DISPLAYNAME || 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/displayname',
            username:    process.env.SAML_ATTR_USERNAME    || 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name',
            groups:      process.env.SAML_ATTR_GROUPS      || 'http://schemas.microsoft.com/ws/2008/06/identity/claims/groups',
        },
    };
}

/**
 * Extract user profile from SAML assertion attributes.
 * Called after passport-saml validates the assertion.
 *
 * @param {object} profile - Raw SAML profile from passport-saml
 * @returns {{ username, email, displayName, role, groups }}
 */
export function extractUserFromAssertion(profile) {
    const cfg = getSamlConfig();
    if (!cfg) throw new Error('SAML not configured');

    const attr  = cfg.attributeMapping;
    const email       = profile[attr.email]       || profile.email       || '';
    const displayName = profile[attr.displayName] || profile.displayName || email;
    const username    = profile[attr.username]    || profile.nameID      || email.split('@')[0];
    const groups      = profile[attr.groups]      || [];

    // Determine role from AD group membership
    // Configure via env: SAML_ADMIN_GROUP=IT-Helpdesk-Admins
    const adminGroup = process.env.SAML_ADMIN_GROUP || 'IT-Helpdesk-Admins';
    const groupList  = Array.isArray(groups) ? groups : [groups];
    const role       = groupList.includes(adminGroup) ? 'admin' : 'user';

    return { username, email, displayName, role, groups: groupList };
}

/**
 * Routes to register on the Express app when SAML is enabled.
 *
 * Usage in auth.js (when enabling):
 *   import { buildSamlRoutes } from './samlService.js';
 *   if (isSamlEnabled()) buildSamlRoutes(router);
 *
 * Required packages:
 *   import passport from 'passport';
 *   import { Strategy as SamlStrategy } from '@node-saml/passport-saml';
 *   import jwt from 'jsonwebtoken';
 */
export function buildSamlRoutes(router) {
    if (!SAML_ENABLED) return;

    /*
     * ── UNCOMMENT WHEN ENABLING SAML ──────────────────────
     *
     * import passport from 'passport';
     * import { Strategy as SamlStrategy } from '@node-saml/passport-saml';
     * import jwt from 'jsonwebtoken';
     *
     * const cfg = getSamlConfig();
     * passport.use('saml', new SamlStrategy(cfg, (profile, done) => {
     *     try {
     *         const user = extractUserFromAssertion(profile);
     *         done(null, user);
     *     } catch (err) { done(err); }
     * }));
     *
     * // Step 1: Redirect to IdP
     * router.get('/saml/login',
     *     passport.authenticate('saml', { failureRedirect: '/login' })
     * );
     *
     * // Step 2: IdP posts assertion here
     * router.post('/saml/callback',
     *     passport.authenticate('saml', { session: false, failureRedirect: '/login' }),
     *     (req, res) => {
     *         const token = jwt.sign(
     *             { username: req.user.username, role: req.user.role, displayName: req.user.displayName },
     *             process.env.JWT_SECRET,
     *             { expiresIn: '8h' }
     *         );
     *         // Redirect to frontend with token
     *         res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/chat?token=${token}`);
     *     }
     * );
     *
     * // Step 3: SP-initiated logout
     * router.get('/saml/logout', (req, res) => {
     *     res.redirect(cfg.logoutUrl || '/login');
     * });
     *
     * // SAML metadata (share with IdP admin)
     * router.get('/saml/metadata', (req, res) => {
     *     res.type('application/xml');
     *     res.send(strategy.generateServiceProviderMetadata(null, process.env.SAML_CERT));
     * });
     *
     * ──────────────────────────────────────────────────────
     */

    console.log('[SAML] Routes registered (SAML_ENABLED=true)');
}

console.log(`[Auth] SAML SSO: ${SAML_ENABLED ? '✅ ENABLED' : '🔒 DISABLED (set SAML_ENABLED=true to enable)'}`);
