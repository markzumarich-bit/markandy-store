let activeCustomerId = "";
let selectedChatFile = null;
let lastRenderedCount = 0;

document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const queryCustomerId = params.get("customer_id");
  activeCustomerId = queryCustomerId ? decodeURIComponent(queryCustomerId) : getCustomerId();

  await loadChatStoreName();
  renderChatNav();
  bindChatEvents();
  await loadMessages(true);

  setInterval(() => loadMessages(false), 3000);
});

async function loadChatStoreName() {
  const { data } = await sb.from("settings").select("site_name").eq("id", 1).single();
  const storeName = (data && data.site_name) ? data.site_name : "Markandy";
  const admin = getAdminSession();
  document.getElementById("chatHeaderTitle").textContent = admin ? `${storeName} — Chat with Customer` : `${storeName} — Chat with Admin`;
  document.getElementById("chatSubtitle").textContent = admin ? `Thread: ${activeCustomerId}` : "Direct support & order updates";
}

function renderChatNav() {
  const nav = document.getElementById("chatNavActions");
  const admin = getAdminSession();
  if (admin) {
    nav.innerHTML = `<a href="see-customer.html" class="nav-btn dark-btn">Orders</a> <a href="admin.html" class="nav-btn dark-btn">&#128081; ${admin.name}</a> <a href="index.html" class="nav-btn gold-btn">Store</a>`;
  } else {
    nav.innerHTML = `<a href="see-order.html" class="nav-btn dark-btn">My Orders</a> <a href="index.html" class="nav-btn gold-btn">Store</a>`;
  }
}

function isNearBottom(streamEl) {
  return streamEl.scrollHeight - streamEl.scrollTop - streamEl.clientHeight < 120;
}

function scrollStreamToBottom(smooth = true) {
  const streamEl = document.getElementById("messagesStream");
  streamEl.scrollTo({ top: streamEl.scrollHeight, behavior: smooth ? "smooth" : "auto" });
}

async function loadMessages(forceScroll = false) {
  const streamEl = document.getElementById("messagesStream");
  const shouldAutoScroll = forceScroll || isNearBottom(streamEl);

  const { data, error } = await sb
    .from("messages")
    .select("*")
    .eq("customer_id", activeCustomerId)
    .order("created_at", { ascending: true });

  if (error) {
    if (lastRenderedCount === 0) {
      streamEl.innerHTML = `<p class="muted-text">Could not load chat: ${error.message}</p>`;
    }
    return;
  }

  const rows = data || [];
  if (rows.length === 0) {
    streamEl.innerHTML = `<p class="muted-text">No messages yet. Start the conversation below.</p>`;
    lastRenderedCount = 0;
    return;
  }

  const admin = getAdminSession();
  const viewerRole = admin ? "admin" : "customer";

  streamEl.innerHTML = rows
    .map((msg) => {
      const isOutgoing = msg.sender_role === viewerRole;
      const timeStr = msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
      const photoHtml = msg.image_url ? `<img src="${msg.image_url}" alt="Chat attachment" class="msg-photo" />` : "";
      const textHtml = msg.message_text ? `<span>${escapeHtml(msg.message_text)}</span>` : "";

      return `
        <div class="msg-row ${isOutgoing ? "outgoing" : "incoming"}">
          <div class="msg-bubble">
           ${photoHtml}
        ${textHtml}
        <button type="button" class="del-msg-btn" onclick="deleteMessage('${msg.id}')">Delete</button>
      </div>
          </div>
          <span class="msg-time">${isOutgoing ? "You" : (msg.sender_role === "admin" ? "Admin" : "Customer")}${timeStr ? " &bull; " + timeStr : ""}</span>
        </div>
      `;
    })
    .join("");

  const hasNewMessages = rows.length > lastRenderedCount;
  lastRenderedCount = rows.length;
  if (forceScroll || (hasNewMessages && shouldAutoScroll)) {
    requestAnimationFrame(() => scrollStreamToBottom(!forceScroll));
  }
}
window.deleteMessage = async function (id) {
  if (!id) return;
  const { error } = await sb.from("messages").delete().eq("id", id);
  if (error) {
    alert("Could not delete message: " + error.message);
    return;
  }
  lastRenderedCount = 0;
  if (typeof loadMessages === "function") {
    await loadMessages(false);
  }
};
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function uploadChatImage(file) {
  const ext = file.name.split(".").pop() || "jpg";
  const filePath = `chats/${activeCustomerId}/${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;
  const { error: uploadError } = await sb.storage
    .from("chat-images")
    .upload(filePath, file, { upsert: false });
  if (uploadError) {
    throw new Error("Photo upload failed: " + uploadError.message);
  }
  const { data } = sb.storage.from("chat-images").getPublicUrl(filePath);
  return data.publicUrl;
}

function clearAttachment() {
  selectedChatFile = null;
  document.getElementById("chatImageInput").value = "";
  document.getElementById("attachmentThumb").src = "";
  document.getElementById("attachmentFileName").textContent = "";
  document.getElementById("attachmentPreviewBar").classList.add("hidden");
}

function bindChatEvents() {
  const fileInput = document.getElementById("chatImageInput");
  const clearAttachBtn = document.getElementById("clearAttachmentBtn");
  const composer = document.getElementById("chatComposer");
  const textInput = document.getElementById("chatMessageInput");
  const sendBtn = document.getElementById("sendMessageBtn");

  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) {
      clearAttachment();
      return;
    }
    selectedChatFile = file;
    document.getElementById("attachmentThumb").src = URL.createObjectURL(file);
    document.getElementById("attachmentFileName").textContent = file.name;
    document.getElementById("attachmentPreviewBar").classList.remove("hidden");
  });

  clearAttachBtn.addEventListener("click", clearAttachment);

  composer.addEventListener("submit", async (e) => {
    e.preventDefault();
    const messageText = textInput.value.trim();
    if (!messageText && !selectedChatFile) return;

    sendBtn.disabled = true;
    sendBtn.textContent = "...";

    try {
      let imageUrl = "";
      if (selectedChatFile) {
        imageUrl = await uploadChatImage(selectedChatFile);
      }

      const admin = getAdminSession();
      const senderRole = admin ? "admin" : "customer";

      const { error } = await sb.from("messages").insert([
        {
          customer_id: activeCustomerId,
          sender_role: senderRole,
          message_text: messageText,
          image_url: imageUrl
        }
      ]);

      if (error) {
        alert("Message failed to send: " + error.message);
        return;
      }

      textInput.value = "";
      clearAttachment();
      await loadMessages(true);
    } catch (err) {
      alert(err.message);
    } finally {
      sendBtn.disabled = false;
      sendBtn.textContent = "Send";
    }
  });
}

