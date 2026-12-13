document.addEventListener("DOMContentLoaded", async () => {
  await loadOrderStoreTitle();
  renderOrderNav();
  await loadMyOrders();
  bindOrderEvents();
});

async function loadOrderStoreTitle() {
  const { data } = await sb.from("settings").select("site_name").eq("id", 1).single();
  if (data && data.site_name) {
    document.getElementById("orderStoreTitle").textContent = `${data.site_name} — My Orders`;
    document.title = `${data.site_name} — My Orders`;
  }
}

function renderOrderNav() {
  const nav = document.getElementById("orderNavActions");
  const admin = getAdminSession();
  let html = `<a href="index.html" class="nav-btn gold-btn">&#8592; Back to Shop</a>`;
  if (admin) {
    html += `<a href="admin.html" class="nav-btn dark-btn">&#128081; ${admin.name}</a>`;
  }
  nav.innerHTML = html;
}

async function loadMyOrders() {
  const listEl = document.getElementById("customerOrdersList");
  const customerId = getCustomerId();

  const { data, error } = await sb
    .from("orders")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (error) {
    listEl.innerHTML = `<p class="muted-text">Could not load orders: ${error.message}</p>`;
    return;
  }

  if (!data || data.length === 0) {
    listEl.innerHTML = `<p class="muted-text">You have no orders yet. Visit the store to place an order.</p>`;
    return;
  }

  listEl.innerHTML = data
    .map((ord) => {
      const dateText = ord.created_at ? new Date(ord.created_at).toLocaleString() : "";
      return `
        <div class="order-card">
          <img src="${ord.product_image || "https://via.placeholder.com/150?text=Markandy"}" alt="${ord.product_name}" />
          <div class="order-details">
            <div class="order-top-row">
              <span class="order-item-name">${ord.product_name}</span>
              <span class="order-status-pill">${ord.status || "Pending"}</span>
            </div>
            <div class="order-price">${ord.product_price} &bull; ${ord.size}</div>
            <p class="order-meta"><strong>Name:</strong> ${ord.customer_name} | <strong>Phone:</strong> ${ord.phone}</p>
            <p class="order-meta"><strong>Location:</strong> ${ord.region}, ${ord.town} — ${ord.location_desc}</p>
            ${dateText ? `<p class="order-meta"><strong>Placed:</strong> ${dateText}</p>` : ""}
          </div>
        </div>
      `;
    })
    .join("");
}

function bindOrderEvents() {
  document.getElementById("chatAdminBtn").addEventListener("click", () => {
    const customerId = getCustomerId();
    window.location.href = `chat.html?customer_id=${encodeURIComponent(customerId)}`;
  });

  document.getElementById("clearOrderBtn").addEventListener("click", async () => {
    const confirmed = confirm("Clear all your order records from this list?");
    if (!confirmed) return;

    const customerId = getCustomerId();
    const statusBanner = document.getElementById("orderStatusMsg");

    const { error } = await sb
      .from("orders")
      .delete()
      .eq("customer_id", customerId);

    if (error) {
      statusBanner.style.background = "#3a171b";
      statusBanner.style.color = "#ff8a93";
      statusBanner.style.borderColor = "#69252c";
      statusBanner.textContent = "Could not clear orders: " + error.message;
      statusBanner.classList.remove("hidden");
      return;
    }

    statusBanner.style.background = "#193824";
    statusBanner.style.color = "#4ade80";
    statusBanner.style.borderColor = "#2b633f";
    statusBanner.textContent = "Your orders have been cleared.";
    statusBanner.classList.remove("hidden");
    await loadMyOrders();
  });
}

