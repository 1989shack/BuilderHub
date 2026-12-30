import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth,
  setPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

function emitAuthReady(detail) {
  window.dispatchEvent(new CustomEvent("bh-auth-ready", { detail }));
}

async function verifyIdentity(user) {
  const token = await user.getIdToken();
  const response = await fetch("/api/gaihp/identity/me", {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store"
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Firebase signed you in, but GAIHP did not accept this session. The Firebase project must have Supabase third-party trust enabled and the role: authenticated claim on this account.");
    }
    throw new Error(payload.detail || "The GAIHP identity service is not ready.");
  }
  return payload;
}

async function initializeBuilderHubAuth() {
  let config;
  try {
    const response = await fetch("/api/config", { cache: "no-store" });
    config = await response.json();
  } catch {
    config = null;
  }

  if (!config || !config.firebaseWebApiKey || !config.firebaseProjectId) {
    window.BHAuth = {
      configured: false,
      currentUser: () => null,
      getIdToken: async () => null,
      verifyIdentity: async () => { throw new Error("Firebase web authentication is not configured on this environment."); },
      signIn: async () => { throw new Error("Firebase web authentication is not configured on this environment."); },
      signUp: async () => { throw new Error("Firebase web authentication is not configured on this environment."); },
      signOut: async () => {},
      requireAuth: async () => { window.location.href = "/sign-in.html"; throw new Error("Sign-in required."); }
    };
    emitAuthReady({ configured: false, user: null });
    return { configured: false };
  }

  const appConfig = {
    apiKey: config.firebaseWebApiKey,
    authDomain: `${config.firebaseProjectId}.firebaseapp.com`,
    projectId: config.firebaseProjectId
  };
  const app = getApps().length ? getApp() : initializeApp(appConfig);
  const auth = getAuth(app);
  await setPersistence(auth, browserSessionPersistence);

  window.BHAuth = {
    configured: true,
    currentUser: () => auth.currentUser,
    getIdToken: async () => auth.currentUser ? auth.currentUser.getIdToken() : null,
    verifyIdentity: async () => {
      if (!auth.currentUser) throw new Error("Please sign in to continue.");
      return verifyIdentity(auth.currentUser);
    },
    signIn: async (email, password) => {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const identity = await verifyIdentity(credential.user);
      return { user: credential.user, identity };
    },
    signUp: async (email, password, displayName) => {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      if (displayName) await updateProfile(credential.user, { displayName });
      await sendEmailVerification(credential.user);
      await credential.user.getIdToken(true);
      const identity = await verifyIdentity(credential.user);
      return { user: credential.user, identity };
    },
    signOut: async () => firebaseSignOut(auth),
    requireAuth: async () => {
      if (!auth.currentUser) {
        const returnTo = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.href = `/sign-in.html?returnTo=${returnTo}`;
        throw new Error("Sign-in required.");
      }
      await verifyIdentity(auth.currentUser);
      return auth.currentUser;
    }
  };

  let resolveInitialAuthState;
  const initialAuthState = new Promise((resolve) => { resolveInitialAuthState = resolve; });
  onAuthStateChanged(auth, (user) => {
    document.querySelectorAll("[data-auth-signed-in]").forEach((node) => { node.hidden = !user; });
    document.querySelectorAll("[data-auth-signed-out]").forEach((node) => { node.hidden = Boolean(user); });
    emitAuthReady({ configured: true, user });
    if (resolveInitialAuthState) {
      resolveInitialAuthState(user);
      resolveInitialAuthState = null;
    }
  });
  await initialAuthState;

  return { configured: true, auth };
}

window.BHAuthReady = initializeBuilderHubAuth().catch((error) => {
  window.BHAuth = { configured: false, currentUser: () => null, getIdToken: async () => null };
  emitAuthReady({ configured: false, user: null, error: error.message });
  return { configured: false, error: error.message };
});
