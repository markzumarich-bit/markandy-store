// Admin2.js
let adminProducts = [];

document.addEventListener("DOMContentLoaded", async () => {
  const admin = requireAdminAccess();
  if (!admin) return;

  document.getElementById("adminWelcome").textContent =
    `Signed in as ${admin.name} (${admin.phone || "Admin"})`;

  await loadCurrentSiteName();
  await loadAdminProducts();
  bindAdminEvents();
});

async function loadCurrentSiteName() {
  const { data } = await sb.from("settings").select("site_name").eq("id", 1).single();
  if (data && data.site_name) {
    document.getElementById("siteNameInput").value = data.site_name;
    document.getElementById("adminHeaderTitle").textContent = `${data.site_name} — Admin`;
  }
}

async function loadAdminProducts() {
  const listEl = document.getElementById("adminProductsList");
  const countEl = document.getElementById("itemCount");

  const { data, error } = await sb
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    listEl.innerHTML = `<p class="muted-text">Error loading items: ${error.message}</p>`;
    return;
  }

  adminProducts = data || [];
  countEl.textContent = adminProducts.length;

  if (adminProducts.length === 0) {
    listEl.innerHTML = `<p class="muted-text">No items in store yet. Add your first item above.</p>`;
    return;
  }

  listEl.innerHTML = adminProducts
    .map(
      (item) => `
      <div class="inv-card">
        <img src="${item.image_url || "https://via.placeholder.com/240x160?text=Markandy"}" alt="${item.name}" />
        <div class="inv-body">
          <span class="inv-cat">${item.category}</span>
          <div class="inv-title">${item.name}</div>
          <div class="inv-price">GH₵ ${item.price}</div>
          <p class="muted-text">${item.description || ""}</p>
          <div class="inv-actions">
            <button type="button" class="edit-btn" onclick="startEditProduct('${item.id}')">Edit</button>
            <button type="button" class="del-btn" onclick="deleteProduct('${item.id}')">Delete</button>
          </div>
        </div>
      </div>
    `
    )
    .join("");
}

async function uploadProductImage(file) {
  const ext = file.name.split(".").pop() || "jpg";
  const filePath = `items/${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;

  const { error: uploadError } = await sb.storage
    .from("markandy-items")
    .upload(filePath, file, { upsert: false });

  if (uploadError) {
    throw new Error("Image upload failed: " + uploadError.message);
  }

  const { data } = sb.storage.from("markandy-items").getPublicUrl(filePath);
  return data.publicUrl;
}

window.startEditProduct = function (id) {
  const item = adminProducts.find((p) => p.id === id);
  if (!item) return;

  document.getElementById("editingProductId").value = item.id;
  document.getElementById("prodName").value = item.name;
  document.getElementById("prodPrice").value = item.price;
  document.getElementById("prodCategory").value = item.category;
  document.getElementById("prodDesc").value = item.description || "";
  document.getElementById("existingImageUrl").value = item.image_url || "";
  document.getElementById("prodImageFile").value = "";

  document.getElementById("formHeading").textContent = "Edit Item";
  document.getElementById("saveProductBtn").textContent = "Update Item";
  document.getElementById("cancelEditBtn").classList.remove("hidden");
  document.getElementById("prodName").focus();
};

function resetProductForm() {
  document.getElementById("productForm").reset();
  document.getElementById("editingProductId").value = "";
  document.getElementById("existingImageUrl").value = "";
  document.getElementById("formHeading").textContent = "Add New Item";
  document.getElementById("saveProductBtn").textContent = "Save Item";
  document.getElementById("cancelEditBtn").classList.add("hidden");
}

window.deleteProduct = async function (id) {
  const confirmed = confirm("Delete this item from the store?");
  if (!confirmed) return;

  const { error } = await sb.from("products").delete().eq("id", id);
  if (error) {
    alert("Could not delete item: " + error.message);
    return;
  }
  await loadAdminProducts();
};

function bindAdminEvents() {
  document.getElementById("signOutBtn").addEventListener("click", () => {
    localStorage.removeItem("markandy_admin_session");
    window.location.replace("index.html");
  });

  document.getElementById("siteNameForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const newName = document.getElementById("siteNameInput").value.trim();
    const statusEl = document.getElementById("siteNameStatus");
    if (!newName) return;

    const { error } = await sb
      .from("settings")
      .upsert({ id: 1, site_name: newName }, { onConflict: "id" });

    if (error) {
      statusEl.style.color = "#ff8a93";
      statusEl.textContent = "Failed: " + error.message;
      return;
    }

    statusEl.style.color = "#4ade80";
    statusEl.textContent = `Website name updated to "${newName}".`;
    document.getElementById("adminHeaderTitle").textContent = `${newName} — Admin`;
  });

  document.getElementById("cancelEditBtn").addEventListener("click", resetProductForm);

  document.getElementById("productForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById("saveProductBtn");
    const statusEl = document.getElementById("productStatus");
    statusEl.textContent = "";

    const editId = document.getElementById("editingProductId").value.trim();
    const name = document.getElementById("prodName").value.trim();
    const price = document.getElementById("prodPrice").value.trim();
    const category = document.getElementById("prodCategory").value;
    const description = document.getElementById("prodDesc").value.trim();
    const fileInput = document.getElementById("prodImageFile");
    let imageUrl = document.getElementById("existingImageUrl").value.trim();

    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
      if (fileInput.files && fileInput.files[0]) {
        imageUrl = await uploadProductImage(fileInput.files[0]);
      }

      const payload = {
        name,
        price,
        category,
        description,
        image_url: imageUrl
      };

      if (editId) {
        const { error } = await sb.from("products").update(payload).eq("id", editId);
        if (error) throw new Error(error.message);
        statusEl.style.color = "#4ade80";
        statusEl.textContent = "Item updated successfully.";
      } else {
        const { error } = await sb.from("products").insert([payload]);
        if (error) throw new Error(error.message);
        statusEl.style.color = "#4ade80";
        statusEl.textContent = "New item added to store.";
      }

      resetProductForm();
      await loadAdminProducts();
    } catch (err) {
      statusEl.style.color = "#ff8a93";
      statusEl.textContent = err.message;
    } finally {
      saveBtn.disabled = false;
      if (!document.getElementById("editingProductId").value) {
        saveBtn.textContent = "Save Item";
      } else {
        saveBtn.textContent = "Update Item";
      }
    }
  });
}
