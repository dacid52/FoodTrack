// --- menu.js ---
// Menu view & management logic
function renderMenuItems(animateList) {
  ensureMenuDialogs();
  const list = document.getElementById('menu-items-list');
  if (!list) return;
  const query = state.menuSearchQuery.toLowerCase();
  const products = state.products.filter((product) =>
    (!query || product.name.toLowerCase().includes(query)) &&
    (state.menuStatusFilter === 'all' || (state.menuStatusFilter === 'active') === product.active));
  setText('menu-total-count', `${state.products.length} món`);
  setText('menu-active-count', String(state.products.filter((item) => item.active).length));
  setText('menu-inactive-count', String(state.products.filter((item) => !item.active).length));
  list.replaceChildren();
  if (!products.length) {
    list.innerHTML = `<p class="py-4 text-center text-xs text-neutral-400">${state.products.length ? 'Không tìm thấy món.' : 'Chưa có món.'}</p>`;
    return;
  }
  products.forEach((product) => {
    const row = document.createElement('div');
    row.className = 'bg-white px-3.5 py-3 rounded-2xl border border-neutral-200/80 shadow-sm flex items-center justify-between gap-2';
    const dimCls = product.active ? '' : ' opacity-55';
    row.innerHTML = `<div class="min-w-0 flex-1 pr-2${dimCls}"><p class="text-[13px] font-bold text-neutral-900 truncate">${escapeHtml(product.name)}</p><p class="text-xs font-extrabold text-primary tabular-nums whitespace-nowrap mt-0.5">${formatMoney(product.price_vnd)} đ</p></div><div class="flex items-center gap-1.5 shrink-0"><label class="relative inline-flex items-center cursor-pointer mr-1"><input type="checkbox" ${product.active ? 'checked' : ''} class="sr-only peer"><div class="w-9 h-5 bg-neutral-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div></label><button class="p-1 rounded-lg text-neutral-400 hover:text-neutral-700" aria-label="Sửa món"><span class="material-symbols-outlined text-[18px]">edit</span></button><button class="p-1 rounded-lg text-neutral-400 hover:text-red-600" aria-label="Xóa món"><span class="material-symbols-outlined text-[18px]">delete</span></button></div>`;
    const controls = row.querySelectorAll('input,button');
    controls[0].addEventListener('change', () => void toggleProductStatus(product.id, controls[0].checked));
    controls[1].addEventListener('click', () => openEditMenuModal(product.id));
    controls[2].addEventListener('click', () => void deleteProduct(product.id));
    list.appendChild(row);
  });
  if (animateList) applyListStagger(list);
}

function filterMenuItems() {
  state.menuSearchQuery = document.getElementById('menu-search-input')?.value.trim() || '';
  renderMenuItems(false);
}

function setMenuStatusFilter(filter) {
  state.menuStatusFilter = ['active', 'inactive'].includes(filter) ? filter : 'all';
  ['all', 'active', 'inactive'].forEach((value) => {
    const button = document.getElementById(`menu-filter-${value}`);
    if (button) button.className = value === state.menuStatusFilter
      ? 'px-3 py-1 rounded-lg bg-neutral-900 text-white font-semibold whitespace-nowrap transition-colors'
      : 'px-3 py-1 rounded-lg bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-50 whitespace-nowrap transition-colors';
  });
  renderMenuItems(true);
}

async function toggleProductStatus(id, active) {
  const product = state.products.find((item) => item.id === id);
  if (!product) return;
  const previousActive = product.active;
  product.active = active;
  renderMenuItems();
  renderSalesProducts();
  renderCartUI();
  try {
    await runWrite('products.active', { id, active });
  } catch (error) {
    try {
      await refreshAll(true);
    } catch (refreshError) {
      product.active = previousActive;
      renderMenuItems();
      renderSalesProducts();
      renderCartUI();
      reportError(refreshError);
    }
    reportError(error);
  }
}

async function deleteProduct(id) {
  const product = state.products.find((item) => item.id === id);
  if (!product || state.busy) return;
  state.pendingDeleteProductId = id;
  setText('delete-product-name', product.name);
  showOverlay(document.getElementById('delete-product-modal'));
}

function closeDeleteProductModal() {
  state.pendingDeleteProductId = null;
  hideOverlay(document.getElementById('delete-product-modal'));
}

async function confirmDeleteProduct() {
  const id = state.pendingDeleteProductId;
  const product = state.products.find((item) => item.id === id);
  if (!product || state.busy) return;
  setBusy(true);
  try {
    await runWrite('products.delete', { id });
    closeDeleteProductModal();
    await refreshAll(true);
    showToast(`Đã xóa món ${product.name}.`);
  } catch (error) { reportError(error); }
  finally { setBusy(false); }
}

function formatMenuPriceInput() {
  formatVndInput(document.getElementById('menu-form-price'));
}

function openEditMenuModal(id) {
  const product = state.products.find((item) => item.id === id);
  setText('menu-modal-title', product ? 'Chỉnh sửa món' : 'Thêm món mới');
  document.getElementById('menu-form-id').value = product?.id || '';
  document.getElementById('menu-form-name').value = product?.name || '';
  const priceInput = document.getElementById('menu-form-price');
  if (priceInput) {
    const rawPrice = product?.price_vnd ? String(Math.trunc(Number(product.price_vnd))) : '';
    priceInput.dataset.raw = rawPrice;
    priceInput.value = rawPrice ? Number(rawPrice).toLocaleString('vi-VN') : '';
  }
  document.getElementById('menu-form-active').checked = product ? product.active : true;
  toggleFormStatusLabel();
  showOverlay(document.getElementById('menu-modal'));
}

function closeMenuModal() { hideOverlay(document.getElementById('menu-modal')); }

function toggleFormStatusLabel() {
  const active = Boolean(document.getElementById('menu-form-active')?.checked);
  const label = document.getElementById('menu-form-status-text');
  if (!label) return;
  label.textContent = active ? 'Đang mở bán' : 'Tạm ngưng phục vụ';
  label.className = active ? 'text-xs font-semibold text-emerald-700' : 'text-xs font-semibold text-neutral-500';
}

async function saveMenuItem() {
  if (state.busy) return;
  const id = document.getElementById('menu-form-id')?.value || null;
  const name = document.getElementById('menu-form-name')?.value.trim() || '';
  const price = parseVndInput(document.getElementById('menu-form-price'));
  const active = Boolean(document.getElementById('menu-form-active')?.checked);
  if (!name || !Number.isSafeInteger(price) || price <= 0) {
    showToast('Vui lòng nhập tên món và giá bán hợp lệ.', true);
    return;
  }
  setBusy(true);
  try {
    await runWrite('products.save', { id, name, description: '', price_vnd: price, active, image_uri: null });
    closeMenuModal();
    await refreshAll(true);
    showToast(id ? `Đã cập nhật ${name}.` : `Đã thêm ${name}.`);
  } catch (error) { reportError(error); }
  finally { setBusy(false); }
}

function ensureMenuDialogs() {
  if (document.getElementById('delete-product-modal')) return;
  (document.getElementById('app-root') || document.body).insertAdjacentHTML('beforeend', `
    <div class="hidden absolute inset-0 bg-black/50 z-[70] flex flex-col justify-end" id="delete-product-modal" data-app-managed-modal><div class="bg-white rounded-t-3xl px-4 pb-4 pt-0 space-y-3 shadow-2xl"><div class="ft-sheet-grabber w-full flex justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing shrink-0 touch-none"><div class="w-10 h-1 bg-neutral-300 rounded-full"></div></div><h3 class="text-sm font-bold text-neutral-900">Xóa món?</h3><p class="text-xs text-neutral-600"><strong id="delete-product-name"></strong> · Lịch sử được giữ.</p><div class="flex gap-2"><button class="flex-1 py-2.5 rounded-xl border border-neutral-200 text-xs font-semibold" onclick="closeDeleteProductModal()">Hủy</button><button class="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold" id="delete-product-confirm-button" onclick="confirmDeleteProduct()">Xóa món</button></div></div></div>
  `);
}
