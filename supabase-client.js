// supabase-client.js
const SUPABASE_URL = "https://qglgvqjpxegxirjamqlm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_VC14ZPHzm-ty_WMN4xMhtw_5ujdFLDq";

const ADMIN_SESSION_STORAGE_KEY = "markandy_admin_session";
const CUSTOMER_ID_STORAGE_KEY = "markandy_customer_id";

function createSupabaseClientSafe() {
  if (typeof window !== "undefined" && window.supabase && typeof window.supabase.createClient === "function") {
    return window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  console.error("Supabase CDN library (supabase-js v2) did not load before supabase-client.js.");
  return null;
}

const sb = createSupabaseClientSafe();

function getCustomerId() {
  try {
    let customerId = localStorage.getItem(CUSTOMER_ID_STORAGE_KEY);
    if (!customerId || !String(customerId).trim()) {
      const randomPart =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
      customerId = `cust_${randomPart}`;
      localStorage.setItem(CUSTOMER_ID_STORAGE_KEY, customerId);
    }
    return customerId;
  } catch (err) {
    return "cust_guest_session";
  }
}

function getAdminSession() {
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.isAdmin !== true || !parsed.name || !String(parsed.name).trim()) {
      return null;
    }
    return {
      isAdmin: true,
      name: String(parsed.name).trim(),
      phone: parsed.phone ? String(parsed.phone).trim() : "",
      signedInAt: parsed.signedInAt || ""
    };
  } catch (err) {
    return null;
  }
}

function clearAdminSession() {
  try {
    localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  } catch (err) {
    // Ignore storage errors
  }
}

function requireAdminAccess(redirectTo = "index.html") {
  const session = getAdminSession();
  if (!session) {
    window.location.replace(redirectTo);
    return null;
  }
  return session;
}

