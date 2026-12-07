// --- dashboard.js ---
// Dashboard view logic
function summaryFor(period) {
  return state.summaries[period] || { revenue: 0, orders: 0, purchases: 0, other: 0, profit: 0 };
}

function topProductsFor(period) {
  return Array.isArray(state.topProducts?.[period]) ? state.topProducts[period] : [];
}

function setMetric(id, amount, kind, sizeCls) {
  const node = document.getElementById(id);
  if (!node) return;
  const parent = node.parentElement;
  const positive = kind === 'income';
  animateNumberText(node, amount, (val) => (val > 0 ? `${positive ? '+' : '−'}${formatMoney(val)}` : '0'));
  if (parent) {
    const colorClass = amount > 0
      ? (kind === 'income' ? 'text-emerald-300' : kind === 'other' ? 'text-slate-200' : 'text-orange-300')
      : 'text-neutral-100';
    parent.className = `${sizeCls || 'text-[13px] tracking-normal'} font-bold ${colorClass} mt-1 leading-tight whitespace-nowrap tabular-nums`;
  }
}

function updateHeroVisualState(summary) {
  const profit = Number(summary.profit) || 0;
  const dotEl = document.getElementById('dash-hero-dot');
  const valEl = document.getElementById('dash-profit-val');
  if (dotEl) {
    dotEl.className = profit > 0
      ? 'w-2 h-2 rounded-full bg-emerald-400 transition-colors duration-200'
      : profit < 0
        ? 'w-2 h-2 rounded-full bg-orange-400 transition-colors duration-200'
        : 'w-2 h-2 rounded-full bg-neutral-400 transition-colors duration-200';
  }
  if (valEl) {
    const sizeCls = heroMainProfitSizeClass(profit);
    const colorCls = profit > 0 ? 'text-emerald-300' : profit < 0 ? 'text-orange-300' : 'text-white';
    valEl.className = `${sizeCls} font-bold tracking-normal leading-none ${colorCls} tabular-nums transition-colors duration-200`;
  }

  const rev = Math.max(0, Number(summary.revenue) || 0);
  const goods = Math.max(0, Number(summary.purchases) || 0);
  const other = Math.max(0, Number(summary.other) || 0);
  const total = rev + goods + other;
  const setBar = (id, val) => {
    const bar = document.getElementById(id);
    if (!bar) return;
    bar.classList.toggle('hidden', val <= 0);
    bar.style.width = total > 0 && val > 0 ? `${(val / total) * 100}%` : '0%';
  };
  setBar('dash-bar-revenue', rev);
  setBar('dash-bar-goods', goods);
  setBar('dash-bar-other', other);
}

function renderDashboard(animateList) {
  const summary = summaryFor(state.currentDashboardFilter);
  const labels = { today: 'LỢI NHUẬN HÔM NAY', yesterday: 'LỢI NHUẬN HÔM QUA', '7days': 'LỢI NHUẬN 7 NGÀY QUA', month: 'LỢI NHUẬN THÁNG NÀY' };
  setText('dash-hero-period-label', labels[state.currentDashboardFilter]);
  setText('dash-order-count-badge', `${summary.orders} đơn`);
  updateHeroVisualState(summary);
  animateNumberText(
    document.getElementById('dash-profit-val'),
    summary.profit,
    (val) => `${val > 0 ? '+' : val < 0 ? '−' : ''}${formatMoney(Math.abs(val))}`
  );
  const subSizeCls = heroSubMetricSizeClass(Math.max(summary.revenue || 0, summary.purchases || 0, summary.other || 0));
  setMetric('dash-revenue-val', summary.revenue, 'income', subSizeCls);
  setMetric('dash-cost-goods', summary.purchases, 'expense', subSizeCls);
  setMetric('dash-cost-other', summary.other, 'other', subSizeCls);
  setText('dash-date-label', `Hôm nay • ${localDate().split('-').reverse().join('/')}`);
  const hour = new Date().getHours();
  const greeting = hour >= 5 && hour < 11
    ? 'Mở hàng đắt khách!'
    : hour >= 11 && hour < 14
      ? 'Trưa nay nhiều đơn!'
      : hour >= 14 && hour < 18
        ? 'Chiều nay đắt hàng!'
        : hour >= 18 && hour < 22
          ? 'Tối nay nổ đơn nhé!'
          : 'Khuya nay chốt đơn!';
  setText('dash-greeting', greeting);
  updateDashFilterPill();
  const topTitles = {
    today: 'Món bán chạy hôm nay',
    yesterday: 'Món bán chạy hôm qua',
    '7days': 'Món bán chạy 7 ngày qua',
    month: 'Món bán chạy tháng này',
  };
  setText('dash-top-products-title', topTitles[state.currentDashboardFilter] || 'Món bán chạy hôm nay');
  const list = document.getElementById('dash-top-products-list');
  if (!list) return;
  list.replaceChildren();
  const topItems = topProductsFor(state.currentDashboardFilter);
  if (!topItems.length) {
    const emptyMsg = state.currentDashboardFilter === 'today'
      ? 'Chưa có món nào được bán hôm nay.'
      : 'Chưa có món nào được bán trong kỳ này.';
    list.innerHTML = `<p class="py-7 px-3.5 text-center text-xs text-neutral-400">${emptyMsg}</p>`;
    return;
  }
  const header = document.createElement('div');
  header.className = 'flex items-center justify-between gap-3 px-3.5 py-2 bg-neutral-50/80 border-b border-neutral-100 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 select-none';
  header.innerHTML = '<span>Món</span><span>Đã bán</span>';
  list.appendChild(header);

  const body = document.createElement('div');
  body.className = 'divide-y divide-neutral-100';
  topItems.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'flex items-center justify-between gap-3 px-3.5 py-2.5';
    row.innerHTML = `<span class="text-[12.5px] font-semibold text-neutral-900 truncate min-w-0 flex-1">${escapeHtml(item.product_name)}</span><span class="text-[13px] font-extrabold text-primary tabular-nums whitespace-nowrap shrink-0">${formatMoney(item.quantity_sold)}</span>`;
    body.appendChild(row);
  });
  list.appendChild(body);
  if (animateList) applyListStagger(body);
}

function updateDashFilterPill() {
  positionSlidingPill('dash-filter-pill', `dash-filter-${state.currentDashboardFilter}`);
}

let _dashFilterReqId = 0;

async function setDashboardFilter(period) {
  const reqId = ++_dashFilterReqId;
  state.currentDashboardFilter = period;
  ['today', 'yesterday', '7days', 'month'].forEach((key) => {
    const button = document.getElementById(`dash-filter-${key}`);
    if (button) button.className = key === period
      ? 'flex-1 relative py-1.5 px-1 rounded-lg font-semibold text-neutral-900 text-center whitespace-nowrap transition-colors'
      : 'flex-1 relative py-1.5 px-1 rounded-lg text-neutral-500 hover:text-neutral-900 text-center whitespace-nowrap transition-colors';
  });
  updateDashFilterPill();
  if (state.summaries[period]) renderDashboard(true);
  try {
    const summary = await requestNative('dashboard.summary', { period });
    state.summaries[period] = summary;
    if (Array.isArray(summary?.topProducts)) {
      state.topProducts[period] = summary.topProducts;
    }
    if (reqId !== _dashFilterReqId) return;
    renderDashboard(false);
  } catch (error) {
    if (reqId === _dashFilterReqId) reportError(error);
  }
}
