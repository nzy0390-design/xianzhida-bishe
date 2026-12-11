const app = document.querySelector('#app');

const { products, meals } = window.XianzhidaCatalog;
const purchaseKey = 'xianzhida:graduation:purchases:v1';
const deliveryTimes = ['18:30–19:00', '19:00–19:30'];
const deliveryRemarks = ['放门口', '电话联系', '缺货请确认'];
const orderDate = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function loadPurchases() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(purchaseKey));
    if (!Array.isArray(saved?.cart) || !Array.isArray(saved.orders)) return { cart: [], orders: [] };

    const cart = saved.cart.filter(item => item && Object.hasOwn(products, item.id) && Number.isSafeInteger(item.qty) && item.qty > 0)
      .map(item => ({ id: item.id, qty: item.qty, recipeIds: recipeIdsFor(item) }));
    const orders = saved.orders.filter(order => order && typeof order.id === 'string' &&
      Number.isFinite(order.createdAt) && Math.abs(order.createdAt) <= 8.64e15 &&
      deliveryTimes.includes(order.time) && (order.remark === '' || deliveryRemarks.includes(order.remark)) &&
      [order.amounts?.subtotal, order.amounts?.delivery, order.amounts?.total].every(Number.isSafeInteger) &&
      Array.isArray(order.items) && order.items.length && order.items.every(item =>
        item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.spec === 'string' &&
        Number.isSafeInteger(item.qty) && item.qty > 0 && Number.isSafeInteger(item.unitPrice) && item.unitPrice >= 0));
    return { cart, orders };
  } catch {
    return { cart: [], orders: [] };
  }
}

function recipeIdsFor(item) {
  return Array.isArray(item.recipeIds)
    ? item.recipeIds.filter(id => Object.hasOwn(meals, id) && meals[id].items.includes(item.id))
    : [];
}

function savePurchases() {
  try {
    window.localStorage.setItem(purchaseKey, JSON.stringify({ cart: state.cart, orders: state.orders }));
  } catch { /* The current session still works when local storage is blocked. */ }
}

function photoMarkup(item, className = '') {
  const label = escapeHtml(item.title || item.name);
  if (item.atlas) {
    const { columns, rows, index } = item.atlas;
    const x = (index % columns) * 100 / (columns - 1);
    const y = Math.floor(index / columns) * 100 / (rows - 1);
    return `<span class="food-photo photo-atlas ${className}" role="img" aria-label="${label}" style="background-image:url('${item.image}');background-size:${columns * 100}% ${rows * 100}%;background-position:${x}% ${y}%"></span>`;
  }
  return `<span class="food-photo ${className}"><img src="${item.image}" alt="${label}" loading="lazy" decoding="async" /></span>`;
}

function imageButton(item, kind, className = '') {
  return `<button class="photo-frame photo-open ${className}" data-action="view-image" data-kind="${kind}" data-id="${item.id}" aria-label="放大查看${escapeHtml(item.title || item.name)}图片">${photoMarkup(item)}<span class="photo-hint">${icon('expand', 16)} 查看大图</span></button>`;
}

function recipeTile(item) {
  return `<button class="recipe-tile" data-action="open-recipe" data-id="${item.id}" aria-label="查看${item.title}菜谱"><span class="photo-frame">${photoMarkup(item)}<span class="recipe-time">${icon('clock-3', 14)} ${item.time}</span></span><span class="recipe-tile-copy"><b>${item.title}</b><small>${item.child ? '1岁以上 · 软烂小份' : item.people + ' · ' + item.scene}</small><span class="tile-bottom"><span>食材 ${money(mealTotal(item))}</span>${icon('arrow-up-right', 18)}</span></span></button>`;
}

function babyNote(compact = false) {
  return `<aside class="baby-note"><b>${icon('heart',18)} 吃之前，留意这几件事</b><p>适用于1岁以上、有相应咀嚼能力的孩子。食物做熟、煮软并按能力切碎或压泥；不额外加盐糖，吃饭时由成人陪同。</p>${compact ? '' : '<p>首次尝试蛋、奶或大豆等食物时，先单独少量尝试，观察反应。已知过敏时避开对应食材，有特殊饮食需求请咨询专业人员。</p>'}<a href="https://www.nhs.uk/best-start-in-life/baby/weaning/what-to-feed-your-baby/over-12-months/" target="_blank" rel="noopener noreferrer">查看喂养参考 ${icon('arrow-up-right',14)}</a></aside>`;
}

function childrenPage() {
  const list=Object.values(meals).filter(meal=>meal.child);
  return `<section class="screen page">${statusBar()}${topbar('儿童辅食')}
    <section class="children-intro"><span class="soft-tag">1岁以上 · 软烂小份</span><h2>小朋友，<br />今天也好好吃饭。</h2><p>蔬菜、鸡肉、蒸蛋和酸奶，慢慢尝试不同味道。</p></section>
    <section class="section"><div class="section-head"><h2 class="section-title">给宝宝的4道小食</h2><span class="result-count">点开查看做法</span></div><div class="recipe-grid">${list.map(recipeTile).join('')}</div>${babyNote()}</section>${bottomNav()}</section>`;
}

function openImage(kind,id) {
  const item=(kind==='meal'?meals:products)[id];
  if(!item || document.querySelector('.image-viewer'))return;
  const opener=document.activeElement;
  const dialog=document.createElement('dialog');
  dialog.className='image-viewer';
  dialog.setAttribute('aria-labelledby','image-viewer-title');
  dialog.innerHTML=`<header class="viewer-head"><div><span>图片详情</span><h2 id="image-viewer-title">${escapeHtml(item.title||item.name)}</h2></div><button class="icon-btn" data-action="close-image" aria-label="关闭大图">${icon('x',24)}</button></header><div class="viewer-scroll"><div class="viewer-picture">${photoMarkup(item)}</div></div><footer class="viewer-footer"><span>图片为设计展示示意</span><button class="outline-btn" data-action="zoom-image" aria-pressed="false">${icon('zoom-in',18)} 放大 2 倍</button></footer>`;
  dialog.addEventListener('close',()=>{dialog.remove();document.body.classList.remove('image-open');opener?.focus();},{once:true});
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  document.body.appendChild(dialog);
  document.body.classList.add('image-open');
  dialog.showModal();
  if(window.lucide)window.lucide.createIcons({attrs:{'stroke-width':1.8}});
}

function loadFavoriteIds() {
  try {
    const saved = JSON.parse(window.localStorage.getItem('xianzhida:favorites') || '[]');
    return Array.isArray(saved) ? saved.filter((id) => Object.hasOwn(products, id)) : [];
  } catch {
    return [];
  }
}

const state = {
  page: 'home',
  mealFilter: '全部',
  omitted: [],
  history: [],
  meal: 'tomato',
  ...loadPurchases(),
  orderId: null,
  category: '全部',
  searchQuery: '',
  favorites: loadFavoriteIds(),
  selectedTime: deliveryTimes[0],
  remark: '',
  toast: '',
};

const icon = (name, size = '') => `<i data-lucide="${name}"${size ? ` style="width:${size}px;height:${size}px"` : ''}></i>`;
const money = (value) => `¥${value.toFixed(2)}`;
const priceInCents = id => Math.round(products[id].price * 100);
const centsMoney = cents => money(cents / 100);
const totalCount = () => state.cart.reduce((sum, item) => sum + item.qty, 0);
const currentMeal = () => meals[state.meal] || meals.tomato;
const selectedMealIds = () => currentMeal().items.filter(id => !state.omitted.includes(id));
const selectedMealTotal = () => selectedMealIds().reduce((sum,id) => sum + products[id].price, 0);
const mealTotal = (meal) => meal.items.reduce((sum, id) => sum + products[id].price, 0);
const escapeHtml = (value) => String(value).replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]));

function basketTotals(items) {
  const subtotal = items.reduce((sum, item) => sum + (item.unitPrice ?? priceInCents(item.id)) * item.qty, 0);
  const delivery = subtotal >= 3900 || !items.length ? 0 : 300;
  return { subtotal, delivery, total: subtotal + delivery };
}

function recipeSources(items) {
  return [...new Set(items.flatMap(recipeIdsFor))].map(id => meals[id]);
}

function runSearch(query) {
  const value = query.trim();
  if (!value) return;
  state.searchQuery = value;
  route('search');
}

function toggleFavorite(id) {
  const isSaved = state.favorites.includes(id);
  state.favorites = isSaved ? state.favorites.filter((productId) => productId !== id) : [...state.favorites, id];
  try { window.localStorage.setItem('xianzhida:favorites', JSON.stringify(state.favorites)); } catch {}
  showToast(isSaved ? `已取消收藏${products[id].name}` : `已收藏${products[id].name}`);
}

function productVisual(product) {
  return `<button class="product-img" data-action="open-product" data-id="${product.id}" aria-label="查看${product.name}商品">${photoMarkup(product)}</button>`;
}

function addToCart(id, qty = 1) {
  addCartItem(id, qty);
  savePurchases();
  showToast(`${products[id].name}已加入购物车`);
}

function addMeal() {
  const selected = selectedMealIds();
  if (!selected.length) return;
  selected.forEach(id => addCartItem(id, 1, [currentMeal().id]));
  savePurchases();
  route('cart');
  showToast('所选食材已加入菜篮');
}

function addCartItem(id, qty = 1, recipeIds = []) {
  const found = state.cart.find((item) => item.id === id);
  if (found) {
    found.qty += qty;
    found.recipeIds = [...new Set([...found.recipeIds, ...recipeIds])];
  } else {
    state.cart.push({ id, qty, recipeIds: [...recipeIds] });
  }
}

function changeQty(id, amount) {
  const found = state.cart.find((item) => item.id === id);
  if (!found) return;
  found.qty += amount;
  if (found.qty <= 0) state.cart = state.cart.filter((item) => item.id !== id);
  savePurchases();
}

function placeOrder() {
  if (state.page !== 'checkout' || !state.cart.length) return;
  const createdAt = Date.now();
  const order = {
    id: `XD-${createdAt.toString(36).toUpperCase()}`,
    createdAt,
    time: state.selectedTime,
    remark: state.remark,
    items: state.cart.map(({ id, qty, recipeIds }) => ({
      id, name: products[id].name, spec: products[id].spec, qty, unitPrice: priceInCents(id), recipeIds: [...recipeIds],
    })),
    amounts: basketTotals(state.cart),
  };
  state.orders.unshift(order);
  state.cart = [];
  state.selectedTime = deliveryTimes[0];
  state.remark = '';
  savePurchases();
  route('order', false, { orderId: order.id });
}

function reorder() {
  const order = state.orders.find(item => item.id === state.orderId);
  const available = order?.items.filter(item => Object.hasOwn(products, item.id));
  if (!available?.length) return;
  available.forEach(item => addCartItem(item.id, item.qty, recipeIdsFor(item)));
  savePurchases();
  route('cart');
  showToast(available.length === order.items.length ? '已把本单食材和原数量加入菜篮' : '已把仍可购买的食材加入菜篮');
}

let toastTimeout;

function showToast(message) {
  state.toast = message;
  render();
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => {
    state.toast = '';
    const toast = document.querySelector('.toast');
    if (toast) toast.classList.remove('show');
  }, 1800);
}

function statusBar() {
  return `<div class="status-bar"><span>9:41</span><span>${icon('wifi', 13)} ${icon('battery-medium', 14)}</span></div>`;
}

function topbar(title, back = true, trailing = `<button class="icon-btn" data-action="cart" aria-label="购物车">${icon('shopping-bag')}</button>`) {
  return `<header class="topbar">
    <div class="back-title">${back ? `<button class="icon-btn" data-action="back" aria-label="返回">${icon('chevron-left')}</button>` : ''}<h1>${title}</h1></div>
    ${trailing}
  </header>`;
}

function bottomNav() {
  const items = [
    ['home', 'house', '首页'], ['category', 'grid-2x2', '分类'], ['tonight', 'notebook-tabs', '菜谱'], ['cart', 'shopping-cart', '购物车'], ['profile', 'user-round', '我的'],
  ];
  return `<nav class="bottom-nav" aria-label="主导航">${items.map(([page, iconName, label]) => `<button class="nav-item ${state.page === page || (page === 'tonight' && ['recipe','children'].includes(state.page)) || (page === 'home' && state.page === 'search') || (page === 'profile' && ['favorites', 'frequent', 'orders', 'order'].includes(state.page)) ? 'active' : ''}" data-page="${page}">${icon(iconName)}${page === 'cart' && totalCount() ? `<span class="count">${totalCount()}</span>` : ''}<span>${label}</span></button>`).join('')}</nav>`;
}

function productRow(product, options = {}) {
  const inCart = state.cart.find((item) => item.id === product.id);
  const action = options.mode === 'cart'
    ? `<div class="quantity"><button data-action="qty" data-id="${product.id}" data-change="-1" aria-label="减少${product.name}数量">−</button><span>${inCart ? inCart.qty : 0}</span><button data-action="qty" data-id="${product.id}" data-change="1" aria-label="增加${product.name}数量">+</button></div>`
    : options.mode === 'favorite'
      ? `<div class="row-actions"><button class="favorite-remove" data-action="toggle-favorite" data-id="${product.id}" aria-label="取消收藏${product.name}">${icon('heart-off')}</button><button class="add-round" data-action="add" data-id="${product.id}" aria-label="加入${product.name}">${icon('plus')}</button></div>`
      : `<button class="add-round" data-action="add" data-id="${product.id}" aria-label="加入${product.name}">${icon('plus')}</button>`;
  return `<article class="product-row ${options.mode === 'cart' ? 'cart-row' : ''}">${productVisual(product)}<div><button class="product-open" data-action="open-product" data-id="${product.id}"><b>${product.name}</b><small>${product.origin} · ${product.spec}</small><span class="price">${money(product.price)}</span></button></div>${action}</article>`;
}

function homePage() {
  const meal = currentMeal().child ? meals.tomato : currentMeal();
  const fresh = ['tomato','spinach','chicken','egg','milk','yogurt'];
  return `<section class="screen page">${statusBar()}
    <div class="home-head"><div class="brand-line"><div><p class="brand">鲜直达<span class="brand-dot"></span></p><p class="brand-sub">好好吃饭，从新鲜开始</p></div></div><div class="search-box"><button class="search-submit" data-action="search-submit" aria-label="搜索">${icon('search')}</button><input data-search-input aria-label="搜索食材或菜谱" placeholder="搜菜谱、蔬菜、肉蛋奶" /></div></div>
    <section class="meal-hero"><div class="meal-copy"><span class="eyebrow">把晚餐交给一点灵感</span><h2>今晚吃什么<span>？</span></h2><p>选一道想吃的，把新鲜食材带回家。</p></div>
      <button class="hero-food photo-frame" data-action="open-recipe" data-id="${meal.id}" aria-label="查看${meal.title}菜谱">${photoMarkup(meal)}<span class="hero-dish-label"><b>${meal.title}</b><small>${meal.time} · ${meal.people} ${icon('arrow-up-right',18)}</small></span></button>
      <div class="hero-footer"><span>今天也要，吃得有滋有味</span><button class="primary-btn appetite-btn" data-page="tonight">帮我选晚餐 ${icon('arrow-right',18)}</button></div>
    </section>
    <section class="section"><div class="section-head"><h2 class="section-title">今天，想怎么吃</h2><button class="section-link" data-page="tonight">全部菜谱 ${icon('chevron-right',16)}</button></div>
      <div class="scene-grid">${[['一人食','一人也吃好','utensils'],['家常菜','熟悉的好味道','cooking-pot'],['蔬菜多一点','添一点新鲜绿','leaf'],['肉蛋奶','每天换着搭','egg']].map(([name,note,i])=>`<button class="scene-card" data-action="meal-filter" data-id="${name}"><span class="scene-icon">${icon(i,24)}</span><b>${name}</b><small>${note}</small></button>`).join('')}</div>
    </section>
    <section class="section"><div class="section-head"><div><span class="eyebrow">给小朋友的一餐</span><h2 class="section-title">儿童辅食</h2></div><button class="section-link" data-page="children">查看4道 ${icon('chevron-right',16)}</button></div>
      <button class="baby-banner" data-page="children"><span><span class="soft-tag">1岁以上 · 软烂小份</span><b>小小一碗，<br />装下自然好味。</b><span>南瓜泥、软粥、蒸蛋，都有做法 ${icon('arrow-right',18)}</span></span><span class="baby-banner-photo">${photoMarkup(meals['baby-mash'])}</span></button>
    </section>
    <section class="section"><div class="section-head"><h2 class="section-title">这一餐，有点灵感</h2><button class="section-link" data-page="tonight">更多菜谱 ${icon('chevron-right',16)}</button></div><div class="recipe-grid">${['tomato','chicken-bowl','greens','milk-oats'].map(id=>recipeTile(meals[id])).join('')}</div></section>
    <section class="section"><div class="section-head"><h2 class="section-title">菜篮子，丰富一点</h2><button class="section-link" data-page="category">逛逛食材 ${icon('chevron-right',16)}</button></div>${fresh.map(id=>productRow(products[id])).join('')}</section>
    <p class="prototype-note">毕业设计交互原型 · 商品与价格为演示数据</p>${bottomNav()}</section>`;
}

function tonightPage() {
  const filters=['全部','一人食','家常菜','蔬菜多一点','肉蛋奶','儿童辅食'];
  const list=Object.values(meals).filter(meal=>state.mealFilter==='全部' || meal.group===state.mealFilter);
  return `<section class="screen page">${statusBar()}${topbar('今晚吃什么')}
    <section class="recipe-intro"><span class="eyebrow">每天换个新鲜吃法</span><h2>想吃的，都在这里。</h2><p>从${Object.keys(meals).length}道菜里选一餐，做法和食材一起看。</p></section>
    <div class="category-tabs" aria-label="菜谱分类">${filters.map(name=>`<button class="category-tab ${state.mealFilter===name?'active':''}" data-action="meal-filter" data-id="${name}" aria-pressed="${state.mealFilter===name}">${name}</button>`).join('')}</div>
    <section class="section recipes-section"><div class="section-head"><h2 class="section-title">${state.mealFilter==='全部'?'全部菜谱':state.mealFilter}</h2><span class="result-count">${list.length} 道</span></div>
    ${state.mealFilter==='儿童辅食'?babyNote(true):''}<div class="recipe-grid">${list.map(recipeTile).join('')}</div></section>${bottomNav()}</section>`;
}

function recipePage() {
  const meal=currentMeal();
  return `<section class="screen page"><div class="page-scroll">${statusBar()}${topbar('菜谱详情')}
    ${imageButton(meal,'meal','recipe-cover')}
    <article class="recipe-card"><span class="eyebrow">${meal.child?'儿童辅食 · 1岁以上':meal.scene}</span><h1>${meal.title}</h1><p class="detail-copy">${meal.desc}</p><div class="recipe-meta"><span>${icon('clock-3',18)} ${meal.time}</span><span>${icon('users-round',18)} ${meal.people}</span><span>${icon('chef-hat',18)} ${meal.difficulty}</span></div><div class="health-tags">${meal.health.map(tag=>`<span>${tag}</span>`).join('')}</div>
    ${meal.allergens?.length?`<p class="allergen-note">${icon('info',16)} 含${meal.allergens.join('、')}，过敏时请避开。</p>`:''}</article>
    <section class="ingredients"><h2>这一餐，需要这些</h2><p class="helper">做菜用量供参考，购买按商品包装规格计算。家里已有的可以取消勾选。</p>${meal.items.map((id,index)=>`<label class="ingredient-row"><input type="checkbox" data-ingredient="${id}" ${state.omitted.includes(id)?'':'checked'} /><span><b>${products[id].name}</b><small>参考用量：${meal.amounts[index]}</small><small>购买规格：${products[id].spec}</small></span><strong>${money(products[id].price)}</strong></label>`).join('')}</section>
    <section class="ingredients"><h2>跟着做，就可以</h2><ol class="recipe-steps">${meal.steps.map(step=>`<li>${step}</li>`).join('')}</ol><p class="helper">${meal.child?'按孩子的食量盛取，质地根据咀嚼和吞咽能力调整。':'调味品按个人口味少量使用，家中常备调味品未计入食材清单。'}</p></section>
    ${meal.child?`<section class="section">${babyNote()}</section>`:''}</div>
    <div class="sticky-buy"><div><small class="helper">所选整包食材 · 配送费另计</small><strong data-meal-total>${money(selectedMealTotal())}</strong></div><button class="primary-btn appetite-btn" data-action="add-meal" ${selectedMealIds().length?'':'disabled'}>选好，加入菜篮 ${icon('shopping-bag',18)}</button></div></section>`;
}

function categoryPage() {
  const categories=['全部','新鲜蔬菜','肉禽蛋类','奶制品','米面粮油','豆制品','调味干货'];
  const currentProducts=Object.values(products).filter(p=>state.category==='全部'||p.category===state.category);
  return `<section class="screen page">${statusBar()}${topbar('新鲜食材')}<div class="category-tabs" aria-label="商品分类">${categories.map(name=>`<button class="category-tab ${state.category===name?'active':''}" data-action="category" data-id="${name}" aria-pressed="${state.category===name}">${name}</button>`).join('')}</div><section class="section"><div class="section-head"><h2 class="section-title">${state.category==='全部'?'蔬菜肉蛋奶，一起买齐':state.category}</h2><span class="result-count">${currentProducts.length} 件</span></div>${currentProducts.map(p=>productRow(p)).join('')}</section><p class="prototype-note">商品、价格及产地均为原型演示数据</p>${bottomNav()}</section>`;
}

function searchPage() {
  const query = state.searchQuery.trim();
  const keyword = query.toLowerCase();
  const productResults = Object.values(products).filter((product) => [product.name, product.origin, product.spec, product.fresh].some((value) => value.toLowerCase().includes(keyword)));
  const mealResults = Object.values(meals).filter((meal) => [meal.title, meal.scene, meal.desc, meal.time, meal.group, ...meal.health, ...meal.items.map((id) => products[id].name)].some((value) => value.toLowerCase().includes(keyword)));
  const resultCount = productResults.length + mealResults.length;
  return `<section class="screen page-scroll page">${statusBar()}${topbar('搜索')}
    <div class="search-page-head"><div class="search-box search-page-box"><button class="search-submit" data-action="search-submit" aria-label="搜索">${icon('search')}</button><input data-search-input value="${escapeHtml(query)}" placeholder="搜索食材、菜谱或产地" />${query ? `<button class="search-clear" data-action="clear-search" aria-label="清空搜索">${icon('x', 15)}</button>` : ''}</div>
    <div class="quick-search"><span>大家常搜</span>${['西兰花', '鸡肉', '牛奶', '儿童辅食'].map((item) => `<button data-action="quick-search" data-id="${item}">${item}</button>`).join('')}</div></div>
    ${resultCount ? `<section class="search-results"><div class="result-summary"><b>“${escapeHtml(query)}”的结果</b><span>找到 ${resultCount} 项</span></div>
      ${productResults.length ? `<section class="search-group"><div class="section-head"><h2 class="section-title">新鲜商品</h2><span class="section-link">${productResults.length} 件</span></div>${productResults.map((product) => productRow(product)).join('')}</section>` : ''}
      ${mealResults.length ? `<section class="search-group"><div class="section-head"><h2 class="section-title">晚餐灵感</h2><span class="section-link">${mealResults.length} 个方案</span></div><div class="search-meals">${mealResults.map((meal) => `<button class="search-meal" data-action="open-recipe" data-id="${meal.id}"><span class="search-meal-photo">${photoMarkup(meal)}</span><span><b>${meal.title}</b><small>${meal.scene} · ${meal.time} · ${money(mealTotal(meal))}</small></span>${icon('chevron-right', 17)}</button>`).join('')}</div></section>` : ''}
    </section>` : `<div class="search-empty"><span>${icon('search-x', 28)}</span><h2>没有找到“${escapeHtml(query)}”</h2><p>换个短一点的关键词，或试试商品名、产地和用餐场景。</p><button class="outline-btn" data-action="quick-search" data-id="番茄">看看番茄相关</button></div>`}
    ${bottomNav()}</section>`;
}

function productPage(id = 'tomato') {
  const product = products[id] || products.tomato;
  const recommendation = product.id === 'tomato' ? '番茄炒蛋，酸甜开胃。' : product.id === 'broccoli' ? '搭配鸡胸或鸡蛋，做一餐轻食。' : '适合搭配今天的晚餐方案。';
  const careTips = { tomato: '室温催熟后冷藏，建议2天内食用。', egg: '保持干燥并冷藏，建议7天内食用。', scallion: '吸水纸包裹后冷藏，减少叶片失水。', garlic: '放在阴凉通风处，避免密封受潮。', rice: '密封置于干燥处，开封后注意防潮。' };
  const relatedMeal = Object.values(meals).find((meal) => meal.items.includes(product.id)) || currentMeal();
  const isSaved = state.favorites.includes(product.id);
  const productActions = `<div class="top-actions"><button class="icon-btn favorite-btn ${isSaved ? 'active' : ''}" data-action="toggle-favorite" data-id="${product.id}" aria-label="${isSaved ? '取消收藏' : '收藏'}${product.name}">${icon(isSaved ? 'heart' : 'heart')}</button><button class="icon-btn" data-action="cart" aria-label="购物车">${icon('shopping-bag')}</button></div>`;
  return `<section class="screen page"><div class="page-scroll">${statusBar()}${topbar('商品详情', true, productActions)}
    <section class="detail-hero">${imageButton(product,'product','detail-photo')}<div class="detail-summary"><h1>${product.name}</h1><div class="fresh-strip"><span>${product.fresh}</span><span>产地直采</span><span>冷链配送</span></div><div style="display:flex;justify-content:space-between;align-items:end"><div><b class="price" style="font-size:23px">${money(product.price)}</b><small style="display:block;color:var(--muted);margin-top:5px">${product.spec}</small></div><span style="color:var(--muted);font-size:14px">${product.origin}</span></div></div></section>
    <section class="detail-section"><h2>新鲜度档案</h2><div class="trust-grid"><div><b>今日到货</b><span>上午完成分拣</span></div><div><b>保存建议</b><span>${careTips[product.id] || '冷藏保存，尽快食用风味更佳。'}</span></div><div><b>安心售后</b><span>不新鲜可退</span></div></div><h2>适合怎么吃</h2><p class="detail-copy">${recommendation}</p><button class="detail-meal-card" data-action="open-recipe" data-id="${relatedMeal.id}"><span class="related-meal-photo">${photoMarkup(relatedMeal)}</span><span><small>用它做今晚这顿</small><b>${relatedMeal.title}</b><em>${relatedMeal.time} · ${money(mealTotal(relatedMeal))}</em></span>${icon('chevron-right')}</button></section>
    </div><div class="sticky-buy"><button class="outline-btn" data-action="add" data-id="${product.id}">加入购物车</button><button class="primary-btn" data-action="buy-now" data-id="${product.id}">加入并结算</button></div></section>`;
}

function favoritesPage() {
  const favoriteProducts = state.favorites.map((id) => products[id]).filter(Boolean);
  return `<section class="screen page-scroll page">${statusBar()}${topbar('我的收藏')}
    ${favoriteProducts.length ? `<section class="section favorite-section"><div class="section-head"><h2 class="section-title">留给下一顿</h2><span class="section-link">${favoriteProducts.length} 件商品</span></div>${favoriteProducts.map((product) => productRow(product, { mode: 'favorite' })).join('')}</section>` : `<div class="favorite-empty"><span>${icon('heart', 28)}</span><h2>还没有收藏商品</h2><p>看到想留到下一顿的食材，点商品详情右上角的爱心即可收藏。</p><button class="primary-btn" data-page="category">去逛新鲜商品</button></div>`}
    ${bottomNav()}</section>`;
}

function feeRows({ subtotal, delivery, total }, label = '合计') {
  return `<div class="summary-row"><span>商品小计</span><span>${centsMoney(subtotal)}</span></div>
    <div class="summary-row"><span>配送费</span><span>${delivery ? centsMoney(delivery) : '免配送费'}</span></div>
    <div class="summary-row total"><span>${label}</span><span>${centsMoney(total)}</span></div>`;
}

function cartPage() {
  const header = topbar('购物车', false, '');
  if (!state.cart.length) {
    return `<section class="screen page">${header}<div class="empty">购物车还是空的。<br />挑一道想做的菜，再选需要买的食材。<br /><button class="primary-btn" data-page="tonight">去选晚餐</button></div>${bottomNav()}</section>`;
  }
  const sources = recipeSources(state.cart);
  return `<section class="screen page">${header}
    ${sources.length ? `<section class="cart-tip"><h2>${icon('notebook-tabs', 18)} 按菜谱选购</h2><p>${sources.map(meal => meal.title).join('、')}</p><p>只购买你加入菜篮的食材，可按包装调整数量。</p></section>` : ''}
    <div class="cart-list">${state.cart.map(item => productRow(products[item.id], { mode: 'cart' })).join('')}</div>
    <section class="cart-summary" aria-label="购物车费用">${feeRows(basketTotals(state.cart))}</section>
    <div class="sticky-buy cart-buy"><span class="purchase-helper">满¥39免配送费</span><button class="primary-btn" data-page="checkout">去结算 ${icon('arrow-right')}</button></div>
    ${bottomNav()}</section>`;
}

function orderItemRows(items) {
  return items.map(item => `<div class="summary-row order-item">
    <span><b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.spec)} × ${item.qty} 份</small></span>
    <span>${centsMoney(item.unitPrice * item.qty)}</span>
  </div>`).join('');
}

function checkoutPage() {
  if (!state.cart.length) return cartPage();
  const amounts = basketTotals(state.cart);
  const items = state.cart.map(item => ({ ...item, ...products[item.id], unitPrice: priceInCents(item.id) }));
  return `<section class="screen page"><div class="page-scroll">${topbar('确认订单', true, '')}
    <div class="checkout-card demo-notice">${icon('info', 20)} <p>本次为模拟下单，无需支付，订单保存在此浏览器。</p></div>
    <section class="checkout-card"><h2>订单食材</h2>${orderItemRows(items)}</section>
    <section class="checkout-card"><h2>配送安排</h2><p>示例收货地址 · 浦东新区青年公寓</p><div class="time-options" aria-label="配送时段">${deliveryTimes.map(time =>
      `<button class="time-option" aria-pressed="${state.selectedTime === time}" data-action="time" data-id="${time}">${time}</button>`).join('')}</div></section>
    <section class="checkout-card"><h2>配送备注 <small class="purchase-helper">选填</small></h2><div class="remark-grid">${deliveryRemarks.map(remark =>
      `<button class="remark" aria-pressed="${state.remark === remark}" data-action="remark" data-id="${remark}">${remark}</button>`).join('')}</div></section>
    <section class="checkout-card" aria-label="结算费用">${feeRows(amounts, '模拟应付')}</section>
    </div><div class="sticky-buy"><div><small class="helper">模拟应付</small><strong>${centsMoney(amounts.total)}</strong></div><button class="primary-btn" data-action="submit-order">模拟下单 ${icon('arrow-right', 18)}</button></div></section>`;
}

function ordersPage() {
  return `<section class="screen page-scroll page">${topbar('我的订单', true, '')}
    ${state.orders.length ? `<div class="checkout-card order-list">${state.orders.map(order => `<button class="order-list-row" data-action="open-order" data-id="${escapeHtml(order.id)}">
      <span><b>${escapeHtml(order.items[0].name)}${order.items.length > 1 ? `等 ${order.items.length} 种食材` : ''}</b><small>${orderDate.format(order.createdAt)} · 模拟订单</small></span>
      <b>${centsMoney(order.amounts.total)}</b>${icon('chevron-right', 18)}
    </button>`).join('')}</div>` : `<div class="empty">还没有模拟订单。<br /><button class="primary-btn" data-page="tonight">去选晚餐</button></div>`}
    ${bottomNav()}</section>`;
}

function orderPage() {
  const order = state.orders.find(item => item.id === state.orderId);
  if (!order) return ordersPage();
  const sources = recipeSources(order.items);
  const count = order.items.reduce((sum, item) => sum + item.qty, 0);
  return `<section class="screen page-scroll page">${topbar('订单详情', true, '')}
    <section class="order-progress">
      <span class="order-status-icon">${icon('check', 22)}</span>
      <div><h2>模拟下单成功</h2><p>${orderDate.format(order.createdAt)} · ${escapeHtml(order.id)}</p></div>
    </section>
    <section class="checkout-card order-delivery"><h2>配送安排</h2><dl><div><dt>演示时段</dt><dd>${order.time}</dd></div><div><dt>配送备注</dt><dd>${order.remark || '无'}</dd></div></dl></section>
    ${sources.length ? `<section class="checkout-card"><h2>这单选了哪些菜</h2>
      ${sources.map(meal => `<button class="order-recipe" data-action="open-recipe" data-id="${meal.id}">
        <span class="order-recipe-image" aria-hidden="true">${photoMarkup(meal)}</span>
        <span><b>${meal.title}</b><small>${meal.time} · ${meal.child ? '1岁以上' : meal.people}</small></span>
        <span class="order-recipe-link">看菜谱 ${icon('chevron-right', 16)}</span>
      </button>`).join('')}
    </section>` : ''}
    <section class="checkout-card"><h2>本单食材 <small class="purchase-helper">${count} 份</small></h2>${orderItemRows(order.items)}</section>
    <section class="checkout-card" aria-label="订单费用">${feeRows(order.amounts, '模拟应付')}</section>
    <section class="checkout-card"><h2>模拟配送进度</h2><ol class="order-steps">
      <li aria-current="step">已下单</li><li>待备货</li><li>待配送</li><li>待送达</li>
    </ol></section>
    <div class="order-actions">${order.items.some(item => Object.hasOwn(products, item.id)) ? `<button class="outline-btn" data-action="again">${icon('shopping-bag', 18)} 再次加入购物车</button>` : ''}<button class="primary-btn" data-page="orders">查看全部订单</button></div>
    ${bottomNav()}</section>`;
}

function frequentPage() {
  const ids = ['egg', 'tomato', 'rice', 'broccoli'];
  const restockTotal = ids.reduce((sum, id) => sum + products[id].price, 0);
  return `<section class="screen page-scroll page">${statusBar()}${topbar('常买清单')}
    <section class="meal-picker"><h2>家庭常备食材</h2><p>这是一份示例清单，可以整单补货，也可以单独选购。</p><button class="primary-btn" data-action="add-frequent">一键补货 ${money(restockTotal)} ${icon('shopping-bag')}</button></section>
    <section class="section">${ids.map((id) => productRow(products[id])).join('')}</section>
    ${bottomNav()}</section>`;
}

function profilePage() {
  const menu = [['package-check', '我的订单', 'orders', `${state.orders.length} 单`], ['repeat-2', '常买清单', 'frequent', '示例'], ['heart', '收藏商品', 'favorites', `${state.favorites.length} 件`]];
  return `<section class="screen page-scroll page">${topbar('我的', false, '')}
    <section class="profile-head"><h2>鲜直达 · 毕业设计</h2><p>查看此浏览器中的模拟订单和收藏。</p></section>
    <section class="section"><div class="menu-list">${menu.map(([iconName, label, page, note]) => `<button class="menu-row" data-page="${page}"><span>${icon(iconName)} &nbsp;${label}</span><span class="menu-end"><small>${note}</small>${icon('chevron-right')}</span></button>`).join('')}</div></section>
    ${bottomNav()}</section>`;
}

function renderPage() {
  if (state.page === 'home') return homePage();
  if (state.page === 'tonight') return tonightPage();
  if (state.page === 'children') return childrenPage();
  if (state.page === 'recipe') return recipePage();
  if (state.page === 'category') return categoryPage();
  if (state.page === 'search') return searchPage();
  if (state.page === 'product') return productPage(state.productId);
  if (state.page === 'cart') return cartPage();
  if (state.page === 'checkout') return checkoutPage();
  if (state.page === 'orders') return ordersPage();
  if (state.page === 'order') return orderPage();
  if (state.page === 'frequent') return frequentPage();
  if (state.page === 'favorites') return favoritesPage();
  if (state.page === 'profile') return profilePage();
  return homePage();
}

function render() {
  app.innerHTML = `<div class="prototype-stage"><div class="phone">${renderPage()}<div role="status" class="toast ${state.toast ? 'show' : ''}">${state.toast}</div></div></div>`;
  if (window.lucide) window.lucide.createIcons({ attrs: { 'stroke-width': 1.8 } });
}

function route(page, push = true, updates = {}) {
  if (push && (state.page !== page || updates.meal || updates.productId || updates.orderId)) {
    state.history.push({ page: state.page, scroll: window.scrollY, meal: state.meal, productId: state.productId,
      orderId: state.orderId, omitted: [...state.omitted], mealFilter: state.mealFilter,
      category: state.category, searchQuery: state.searchQuery });
  }
  Object.assign(state, updates);
  window.clearTimeout(toastTimeout);
  state.toast = '';
  state.page=page;
  render();
  window.scrollTo({top:0,behavior:'auto'});
}

document.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action], [data-page]');
  if (!target) return;
  const { action, page, id, change } = target.dataset;
  if (page) { if(page === 'tonight')state.mealFilter='全部'; route(page); return; }
  if (action === 'view-image') { openImage(target.dataset.kind,id); return; }
  if (action === 'close-image') { document.querySelector('.image-viewer')?.close(); return; }
  if (action === 'zoom-image') { const dialog=target.closest('dialog'); const zoomed=dialog.classList.toggle('zoomed'); target.setAttribute('aria-pressed',String(zoomed)); target.innerHTML=zoomed?'恢复原大小':'放大 2 倍'; return; }
  if (action === 'meal-filter') { state.mealFilter=id; if(state.page!=='tonight')route('tonight'); else render(); return; }
  if (action === 'back') {
    const previous=state.history.pop();
    if(previous){const {scroll,...view}=previous;Object.assign(state,view);render();window.scrollTo({top:scroll,behavior:'auto'});}
    else route('home',false);
    return;
  }
  if (action === 'cart') { route('cart'); return; }
  if (action === 'open-recipe') { route('recipe',true,{meal:id,omitted:[]}); return; }
  if (action === 'open-current-recipe') { route('recipe'); return; }
  if (action === 'open-product') { route('product',true,{productId:id}); return; }
  if (action === 'toggle-favorite') { toggleFavorite(id); return; }
  if (action === 'add') { addToCart(id); return; }
  if (action === 'add-meal') { addMeal(); return; }
  if (action === 'qty') { changeQty(id, Number(change)); render(); return; }
  if (action === 'category') { state.category = id; render(); return; }
  if (action === 'search-submit') { const input = document.querySelector('[data-search-input]'); runSearch(input ? input.value : ''); return; }
  if (action === 'quick-search') { runSearch(id); return; }
  if (action === 'clear-search') { state.searchQuery = ''; route('home'); return; }
  if (action === 'buy-now') { addCartItem(id); savePurchases(); route('checkout'); return; }
  if (action === 'time' || action === 'remark') {
    if (action === 'time') state.selectedTime = id;
    else state.remark = state.remark === id ? '' : id;
    const selected = action === 'time' ? state.selectedTime : state.remark;
    target.parentElement.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.id === selected)));
    return;
  }
  if (action === 'submit-order') { placeOrder(); return; }
  if (action === 'open-order') { route('order', true, { orderId: id }); return; }
  if (action === 'again') { reorder(); return; }
  if (action === 'add-frequent') {
    ['egg', 'tomato', 'rice', 'broccoli'].forEach(productId => addCartItem(productId));
    savePurchases();
    showToast('常买食材已加入购物车');
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && event.target.matches('[data-search-input]')) runSearch(event.target.value);
});

document.addEventListener('change', (event) => {
  const id=event.target.dataset.ingredient;
  if(!id)return;
  state.omitted=event.target.checked?state.omitted.filter(value=>value!==id):[...new Set([...state.omitted,id])];
  document.querySelector('[data-meal-total]').textContent=money(selectedMealTotal());
  document.querySelector('[data-action="add-meal"]').disabled=selectedMealIds().length===0;
});

render();
