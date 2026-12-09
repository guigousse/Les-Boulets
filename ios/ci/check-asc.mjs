/**
 * Vérifie la clé API App Store Connect avant de mobiliser un Mac :
 * signature d'un jeton (ES256), appel à l'API d'Apple, présence de l'app.
 * Variables : ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8, BUNDLE_ID.
 */
import { createPrivateKey, sign } from 'node:crypto';

const { ASC_KEY_ID = '', ASC_ISSUER_ID = '', ASC_KEY_P8 = '', BUNDLE_ID = '' } = process.env;
const fail = (title, msg) => {
  console.log(`::error title=${title}::${msg}`);
  process.exit(1);
};

const keyId = ASC_KEY_ID.trim();
const issuer = ASC_ISSUER_ID.trim();
if (!/^[A-Z0-9]{10}$/.test(keyId)) fail('ASC_KEY_ID', `format inattendu (${keyId.length} caractères) : attendu 10 lettres/chiffres, comme dans AuthKey_XXXXXXXXXX.p8`);
if (!/^[0-9a-f-]{36}$/i.test(issuer)) fail('ASC_ISSUER_ID', `format inattendu (${issuer.length} caractères) : attendu un identifiant du type 69a6de7e-xxxx-xxxx-xxxx-xxxxxxxxxxxx`);
if (!ASC_KEY_P8.includes('BEGIN PRIVATE KEY') || !ASC_KEY_P8.includes('END PRIVATE KEY')) fail('ASC_KEY_P8', 'le contenu doit inclure les lignes -----BEGIN PRIVATE KEY----- et -----END PRIVATE KEY-----');

let key;
try {
  key = createPrivateKey(ASC_KEY_P8.trim() + '\n');
} catch (e) {
  fail('ASC_KEY_P8', `clé illisible : ${e.message}`);
}

const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const head = b64({ alg: 'ES256', kid: keyId, typ: 'JWT' });
const body = b64({ iss: issuer, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' });
const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
const token = `${head}.${body}.${sig}`;

const res = await fetch(`https://api.appstoreconnect.apple.com/v1/apps?filter[bundleId]=${encodeURIComponent(BUNDLE_ID)}&fields[apps]=name,bundleId`, {
  headers: { Authorization: `Bearer ${token}` },
});
if (res.status === 401)
  fail('Clé API refusée', 'Apple refuse la clé (401). ASC_KEY_ID doit être celui du fichier AuthKey_<ID>.p8 utilisé pour ASC_KEY_P8, ASC_ISSUER_ID celui affiché en haut de la page des clés API (clés « d’équipe », pas « individuelles »), et la clé ne doit pas être révoquée.');
if (res.status === 403) fail('Droits insuffisants', 'La clé est valide mais n’a pas les droits nécessaires : il faut le rôle Admin.');
if (!res.ok) fail('App Store Connect', `réponse inattendue ${res.status} : ${(await res.text()).slice(0, 300)}`);
const apps = (await res.json()).data ?? [];
if (!apps.length) fail('App introuvable', `La clé fonctionne, mais aucune app avec le bundle ID ${BUNDLE_ID} n’existe dans App Store Connect : créez la fiche (Apps → + → Nouvelle app).`);
console.log(`Clé API valide. App trouvée : ${apps[0].attributes.name} (${apps[0].attributes.bundleId}).`);
