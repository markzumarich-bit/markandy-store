let allOrdersCache = [];

document.addEventListener("DOMContentLoaded", async () => {
  const admin = requireAdminAccess();
  if (!admin) return;

  document.getElementById("custAdminSub").textContent = `Admin: ${admin.name} — Customer orders & delivery tracking`;
  await loadCustStoreTitle();
  await loadAllCustomerOrders();
  bindCustEvents();
});

async function loadCustStoreTitle() {
  const { data } = await sb.from("settings").select("site_name").eq("id", 1).single();
  if (data && data.site_name) {
    document.getElementById("custHeaderTitle").textContent = `${data.site_name} — Customer Orders`;
    document.title = `${data.site_name} — Customer Orders`;
  }
}

async function loadAllCustomerOrders() {
  const listEl = document.getElementById("allCustomerOrdersList");

  const { data, error } = await sb
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    listEl.innerHTML = `<p class="muted-text">Could not load orders: ${error.message}</p>`;
    return;
  }

  allOrdersCache = data || [];
  renderFilteredOrders();
}

function renderFilteredOrders() {
  const listEl = document.getElementById("allCustomerOrdersList");
  const searchTerm = document.getElementById("orderSearchInput").value.trim().toLowerCase();
  const statusFilter = document.getElementById("statusFilterSelect").value;

  const filtered = allOrdersCache.filter((ord) => {
    const matchesStatus = statusFilter === "ALL" || (ord.status || "Pending") === statusFilter;
    const blob = [
      ord.customer_name,
      ord.phone,
      ord.product_name,
      ord.region,
      ord.town,
      ord.location_desc,
      ord.size
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch = !searchTerm || blob.includes(searchTerm);
    return matchesStatus && matchesSearch;
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `<p class="muted-text">No matching customer orders found.</p>`;
    return;
  }

  listEl.innerHTML = filtered
    .map((ord) => {
      const dateStr = ord.created_at ? new Date(ord.created_at).toLocaleString() : "";
      const currentStatus = ord.status || "Pending";

      return `
        <div class="cust-order-card">
          <img src="${ord.product_image || "https://via.placeholder.com/150?text=Markandy"}" alt="${ord.product_name}" />
          <div class="cust-order-body">
            <div class="cust-order-top">
              <span class="cust-item-title">${ord.product_name}</span>
              <span class="cust-price">${ord.product_price} &bull; ${ord.size}</span>
            </div>
            <p class="cust-info">
              <strong>Customer:</strong> ${ord.customer_name} &bull; <strong>Phone:</strong> ${ord.phone}
            </p>
            <p class="cust-info">
              <strong>Delivery:</strong> ${ord.region}, ${ord.town} — ${ord.location_desc}
            </p>
            ${dateStr ? `<p class="cust-info"><strong>Date:</strong> ${dateStr}</p>` : ""}

            <div class="cust-actions-row">
              <select class="status-select" onchange="updateOrderStatus('${ord.id}', this.value)">
                <option value="Pending" ${currentStatus === "Pending" ? "selected" : ""}>Pending</option>
                <option value="Confirmed" ${currentStatus === "Confirmed" ? "selected" : ""}>Confirmed</option>
                <option value="Delivered" ${currentStatus === "Delivered" ? "selected" : ""}>Delivered</option>
                <option value="Cancelled" ${currentStatus === "Cancelled" ? "selected" : ""}>Cancelled</option>
              </select>

              <button type="button" class="chat-customer-btn" onclick="openCustomerChat('${encodeURIComponent(ord.customer_id)}')">
                &#128172; Chat Customer
              </button>

              <button type="button" class="delete-order-btn" onclick="removeOrderRecord('${ord.id}')">
                Delete
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

window.updateOrderStatus = async function (orderId, newStatus) {
  const banner = document.getElementById("custStatusBanner");
  const { error } = await sb
    .from("orders")
    .update({ status: newStatus })
    .eq("id", orderId);

  if (error) {
    banner.style.background = "#3a171b";
    banner.style.color = "#ff8a93";
    banner.style.borderColor = "#69252c";
    banner.textContent = "Status update failed: " + error.message;
    banner.classList.remove("hidden");
    return;
  }

  const target = allOrdersCache.find((o) => String(o.id) === String(orderId));
  if (target) target.status = newStatus;

  banner.style.background = "#193824";
  banner.style.color = "#4ade80";
  banner.style.borderColor = "#2b633f";
  banner.textContent = `Order status updated to "${newStatus}".`;
  banner.classList.remove("hidden");
  renderFilteredOrders();
};

window.openCustomerChat = function (encodedCustomerId) {
  window.location.href = `chat.html?customer_id=${encodedCustomerId}`;
};

window.removeOrderRecord = async function (orderId) {
  const confirmed = confirm("Delete this order record?");
  if (!confirmed) return;

  const { error } = await sb.from("orders").delete().eq("id", orderId);
  if (error) {
    alert("Could not delete order: " + error.message);
    return;
  }

  await loadAllCustomerOrders();
};

function bindCustEvents() {
  document.getElementById("orderSearchInput").addEventListener("input", renderFilteredOrders);
  document.getElementById("statusFilterSelect").addEventListener("change", renderFilteredOrders);
  document.getElementById("custSignOutBtn").addEventListener("click", () => {
    localStorage.removeItem("markandy_admin_session");
    window.location.replace("index.html");
  });
}

