// mark2.js
let allProducts = [];
let selectedProduct = null;

document.addEventListener("DOMContentLoaded", async () => {
  await loadSiteTitle();
  await loadProducts();
  renderMenuLinks();
  setupEventListeners();
});

// 1. Load live editable website name from Supabase
async function loadSiteTitle() {
  const { data } = await sb.from("settings").select("site_name").eq("id", 1).single();
  if (data && data.site_name) {
    document.getElementById("siteTitle").textContent = data.site_name;
    document.title = `${data.site_name} — Luxury & Streetwear`;
  }
}

// 2. Load all items from Supabase
async function loadProducts() {
  const grid = document.getElementById("productsGrid");
  const { data, error } = await sb
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    grid.innerHTML = `<p class="loading-text">Could not load items. Check your connection.</p>`;
    return;
  }

  allProducts = data || [];
  renderProducts("All");
}

function renderProducts(category) {
  const grid = document.getElementById("productsGrid");
  const filtered =
    category === "All"
      ? allProducts
      : allProducts.filter((p) => p.category.toLowerCase() === category.toLowerCase());

  if (filtered.length === 0) {
    grid.innerHTML = `<p class="loading-text">No items in this category yet.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (item) => `
      <div class="product-card">
        <img src="${item.image_url || "https://via.placeholder.com/300x200?text=Markandy"}" alt="${item.name}" />
        <div class="product-info">
          <span class="cat-pill">${item.category}</span>
          <h3>${item.name}</h3>
          <p class="product-desc">${item.description || ""}</p>
          <p class="price-tag">GH₵ ${item.price}</p>
          <button class="order-btn" onclick="openOrderModal('${item.id}')">Order Now</button>
        </div>
      </div>
    `
    )
    .join("");
}

// 3. Build Hamburger Menu (Shows Admin Name Shortcut if already signed in)
function renderMenuLinks() {
  const menuLinks = document.getElementById("menuLinks");
  const admin = getAdminSession();

  let html = "";
  if (admin) {
    // Admin is signed in: one-tap jump directly to admin.html without re-entering code
    html += `<a href="admin.html" class="drawer-link admin-badge">&#128081; ${admin.name} (Admin Panel)</a>`;
    html += `<a href="see-customer.html" class="drawer-link">&#128230; All Customer Orders</a>`;
  } else {
    html += `<a href="admin-sigin.html" class="drawer-link">&#128274; Admin Sign In</a>`;
  }

  html += `<a href="see-order.html" class="drawer-link">&#128717; Check My Orders</a>`;
  html += `<button type="button" class="drawer-link" onclick="closeMenu()">&#8592; Back to Shop</button>`;

  menuLinks.innerHTML = html;
}

// 4. Open Order Popup (2A1) with smart shoe/clothing sizes
window.openOrderModal = function (productId) {
  selectedProduct = allProducts.find((p) => p.id === productId);
  if (!selectedProduct) return;

  document.getElementById("orderItemImg").src =
    selectedProduct.image_url || "https://via.placeholder.com/150?text=Markandy";
  document.getElementById("orderItemName").textContent = selectedProduct.name;
  document.getElementById("orderItemPrice").textContent = selectedProduct.price;
  document.getElementById("orderItemCat").textContent = selectedProduct.category;

  const sizeSelect = document.getElementById("itemSize");
  const sizeLabel = document.getElementById("sizeLabel");
  const cat = selectedProduct.category.toLowerCase();

  if (cat.includes("shoe") || cat.includes("sneaker") || cat.includes("boot")) {
    sizeLabel.textContent = "Select Shoe Size";
    sizeSelect.innerHTML = [38, 39, 40, 41, 42, 43, 44, 45, 46]
      .map((s) => `<option value="Shoe Size ${s}">Size ${s}</option>`)
      .join("");
  } else if (cat.includes("watch") || cat.includes("accessor")) {
    sizeLabel.textContent = "Select Option";
    sizeSelect.innerHTML = `<option value="Standard / One Size">Standard / One Size</option>`;
  } else {
    sizeLabel.textContent = "Select Clothing Size";
    sizeSelect.innerHTML = ["Small (S)", "Medium (M)", "Large (L)", "Extra Large (XL)", "XXL"]
      .map((s) => `<option value="${s}">${s}</option>`)
      .join("");
  }

  // Pre-fill saved customer name/phone if they ordered before
  document.getElementById("customerName").value = localStorage.getItem("markandy_cust_name") || "";
  document.getElementById("customerPhone").value = localStorage.getItem("markandy_cust_phone") || "";

  document.getElementById("orderForm").classList.remove("hidden");
  document.getElementById("orderSuccessBox").classList.add("hidden");
  document.getElementById("orderOverlay").classList.remove("hidden");
};

function setupEventListeners() {
  // Menu open/close
  document.getElementById("menuBtn").addEventListener("click", () => {
    renderMenuLinks();
    document.getElementById("menuOverlay").classList.remove("hidden");
  });
  document.getElementById("closeMenuBtn").addEventListener("click", closeMenu);

  // Order modal close
  document.getElementById("closeOrderBtn").addEventListener("click", () => {
    document.getElementById("orderOverlay").classList.add("hidden");
  });
  document.getElementById("doneOrderBtn").addEventListener("click", () => {
    document.getElementById("orderOverlay").classList.add("hidden");
  });

  // Category filter clicks
  document.querySelectorAll(".cat-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".cat-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderProducts(btn.dataset.cat);
    });
  });

  // Submit detailed order to Supabase
  document.getElementById("orderForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;

    const btn = document.getElementById("submitOrderBtn");
    btn.disabled = true;
    btn.textContent = "Sending Order...";

    const customerId = getCustomerId();
    const customerName = document.getElementById("customerName").value.trim();
    const phone = document.getElementById("customerPhone").value.trim();
    const size = document.getElementById("itemSize").value;
    const region = document.getElementById("customerRegion").value.trim();
    const town = document.getElementById("customerTown").value.trim();
    const locationDesc = document.getElementById("locationDesc").value.trim();

    localStorage.setItem("markandy_cust_name", customerName);
    localStorage.setItem("markandy_cust_phone", phone);

    const { error } = await sb.from("orders").insert([
      {
        customer_id: customerId,
        customer_name: customerName,
        phone: phone,
        product_name: selectedProduct.name,
        product_price: selectedProduct.price,
        product_image: selectedProduct.image_url || "",
        size: size,
        region: region,
        town: town,
        location_desc: locationDesc
      }
    ]);

    btn.disabled = false;
    btn.textContent = "Send Order";

    if (error) {
      alert("Error sending order: " + error.message);
      return;
    }

    // Show "Order has been sent!" confirmation screen
    document.getElementById("orderForm").classList.add("hidden");
    document.getElementById("orderSuccessBox").classList.remove("hidden");
  });
}

window.closeMenu = function () {
  document.getElementById("menuOverlay").classList.add("hidden");
};

