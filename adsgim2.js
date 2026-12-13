const ADMIN_SECRET_PASSCODE = "Mark2.0.2.0andy";

document.addEventListener("DOMContentLoaded", () => { const existingSession = getAdminSession(); if (existingSession) { window.location.replace("admin.html"); return; }

const form = document.getElementById("adminSigninForm"); const errorBox = document.getElementById("signinError");

const savedMeta = JSON.parse(localStorage.getItem("markandy_admin_meta") || "{}"); if (savedMeta.name) document.getElementById("adminName").value = savedMeta.name; if (savedMeta.phone) document.getElementById("adminPhone").value = savedMeta.phone;

form.addEventListener("submit", (e) => { e.preventDefault(); errorBox.classList.add("hidden"); errorBox.textContent = "";

const name = document.getElementById("adminName").value.trim();
const phone = document.getElementById("adminPhone").value.trim();
const passcode = document.getElementById("adminPasscode").value;

if (!name || !phone) {
  showError("Please enter both your admin name and phone number.");
  return;
}

if (passcode !== ADMIN_SECRET_PASSCODE) {
  showError("Invalid secret passcode. Access denied.");
  return;
}

const sessionData = {
  isAdmin: true,
  name: name,
  phone: phone,
  signedInAt: new Date().toISOString()
};

localStorage.setItem("markandy_admin_session", JSON.stringify(sessionData));
localStorage.setItem("markandy_admin_meta", JSON.stringify({ name, phone }));

window.location.replace("admin.html");

});

function showError(msg) { errorBox.textContent = msg; errorBox.classList.remove("hidden"); } });
