// API Configuration
const API_BASE = 'http://127.0.0.1:8000/api';

// Global variables
let currentUser = null;
let accessToken = localStorage.getItem('accessToken');
let products = [];
let cart = [];

// DOM Elements
const elements = {
    loginBtn: document.getElementById('login-btn'),
    registerBtn: document.getElementById('register-btn'),
    logoutBtn: document.getElementById('logout-btn'),
    loginModal: document.getElementById('login-modal'),
    registerModal: document.getElementById('register-modal'),
    productsGrid: document.getElementById('products-grid'),
    cartSection: document.getElementById('cart-section'),
    cartItems: document.getElementById('cart-items'),
    cartTotal: document.getElementById('cart-total'),
    searchInput: document.getElementById('search-input'),
    categoryFilter: document.getElementById('category-filter'),
    sortSelect: document.getElementById('sort-select'),
    checkoutBtn: document.getElementById('checkout-btn')
};

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initApp();
    loadProducts();
    loadCart();
    setupEventListeners();
});

function initApp() {
    // Check if user is logged in
    if (accessToken) {
        updateAuthUI(true);
    }
}

function setupEventListeners() {
    // Auth buttons
    elements.loginBtn.addEventListener('click', () => showModal('login-modal'));
    elements.registerBtn.addEventListener('click', () => showModal('register-modal'));
    elements.logoutBtn.addEventListener('click', logout);

    // Modal close buttons
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', () => {
            document.querySelectorAll('.modal').forEach(modal => {
                modal.style.display = 'none';
            });
        });
    });

    // Forms
    document.getElementById('login-form').addEventListener('submit', login);
    document.getElementById('register-form').addEventListener('submit', register);

    // Search and filters
    elements.searchInput.addEventListener('input', filterProducts);
    elements.categoryFilter.addEventListener('change', filterProducts);
    elements.sortSelect.addEventListener('change', filterProducts);

    // Navigation
    document.querySelector('a[href="#cart"]').addEventListener('click', showCart);
    document.querySelector('a[href="#products"]').addEventListener('click', showProducts);

    // Checkout
    elements.checkoutBtn.addEventListener('click', checkout);
}

// API Functions
async function apiRequest(url, options = {}) {
    const config = {
        headers: {
            'Content-Type': 'application/json',
        },
        ...options
    };

    if (accessToken) {
        config.headers['Authorization'] = `Bearer ${accessToken}`;
    }

    try {
        const response = await fetch(`${API_BASE}${url}`, config);
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.detail || 'API request failed');
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        alert(error.message);
        throw error;
    }
}

// Auth Functions
async function login(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    try {
        const data = await apiRequest('/auth/token/', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });

        accessToken = data.access;
        localStorage.setItem('accessToken', accessToken);
        updateAuthUI(true);
        hideModal('login-modal');
        loadCart();
        alert('Login successful!');
    } catch (error) {
        alert('Login failed: ' + error.message);
    }
}

async function register(e) {
    e.preventDefault();
    const username = document.getElementById('register-username').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const password2 = document.getElementById('register-password2').value;

    if (password !== password2) {
        alert('Passwords do not match!');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/users/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ username, email, password, password2 })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || JSON.stringify(errorData));
        }

        const data = await response.json();
        hideModal('register-modal');
        alert('Registration successful! Please login.');
        
    } catch (error) {
        console.error('Registration error:', error);
        alert('Registration failed: ' + error.message);
    }
}

function logout() {
    accessToken = null;
    localStorage.removeItem('accessToken');
    updateAuthUI(false);
    cart = [];
    updateCartUI();
    alert('Logged out successfully!');
}

function updateAuthUI(isLoggedIn) {
    elements.loginBtn.style.display = isLoggedIn ? 'none' : 'block';
    elements.registerBtn.style.display = isLoggedIn ? 'none' : 'block';
    elements.logoutBtn.style.display = isLoggedIn ? 'block' : 'none';
}

// Product Functions
async function loadProducts() {
    try {
        const data = await apiRequest('/products/');
        products = data.results;
        displayProducts(products);
        populateCategories(data.results);
    } catch (error) {
        console.error('Failed to load products:', error);
    }
}

function displayProducts(productsToDisplay) {
    elements.productsGrid.innerHTML = productsToDisplay.map(product => `
        <div class="product-card">
            <div class="product-image">
                ${product.images && product.images.length > 0 ? 
                    `<img src="http://127.0.0.1:8000${product.images[0].image}" alt="${product.name}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 8px;">` :
                    '🛍️'
                }
            </div>
            <h3 class="product-title">${product.name}</h3>
            <div class="product-price">$${product.price}</div>
            <div class="product-category">${product.category_name}</div>
            <div class="product-rating">
                ⭐ ${product.average_rating || 0} (${product.review_count || 0} reviews)
            </div>
            <button class="add-to-cart" onclick="addToCart(${product.id})" 
                    ${!accessToken ? 'disabled' : ''}>
                ${!accessToken ? 'Login to Add' : 'Add to Cart'}
            </button>
        </div>
    `).join('');
}

function populateCategories(products) {
    const categories = [...new Set(products.map(p => p.category_name))];
    elements.categoryFilter.innerHTML = '<option value="">All Categories</option>' +
        categories.map(cat => `<option value="${cat}">${cat}</option>`).join('');
}

function filterProducts() {
    let filtered = [...products];
    
    // Search filter
    const searchTerm = elements.searchInput.value.toLowerCase();
    if (searchTerm) {
        filtered = filtered.filter(product => 
            product.name.toLowerCase().includes(searchTerm) ||
            product.description.toLowerCase().includes(searchTerm)
        );
    }
    
    // Category filter
    const category = elements.categoryFilter.value;
    if (category) {
        filtered = filtered.filter(product => product.category_name === category);
    }
    
    // Sort
    const sortBy = elements.sortSelect.value;
    if (sortBy) {
        filtered.sort((a, b) => {
            if (sortBy === 'price') return a.price - b.price;
            if (sortBy === '-price') return b.price - a.price;
            return 0;
        });
    }
    
    displayProducts(filtered);
}

// Cart Functions
async function loadCart() {
    if (!accessToken) {
        cart = [];
        updateCartUI();
        return;
    }

    try {
        const data = await apiRequest('/cart/');
        cart = data.results;
        updateCartUI();
    } catch (error) {
        console.error('Failed to load cart:', error);
    }
}

async function addToCart(productId) {
    if (!accessToken) {
        alert('Please login to add items to cart');
        return;
    }

    try {
        await apiRequest('/cart/', {
            method: 'POST',
            body: JSON.stringify({ product: productId, quantity: 1 })
        });
        
        await loadCart();
        alert('Product added to cart!');
    } catch (error) {
        alert('Failed to add to cart: ' + error.message);
    }
}

function updateCartUI() {
    if (!elements.cartItems) return;

    elements.cartItems.innerHTML = cart.map(item => `
        <div class="cart-item">
            <div class="cart-item-image">
                ${item.product_image ? 
                    `<img src="http://127.0.0.1:8000${item.product_image}" alt="${item.product_name}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 6px;">` :
                    '🛍️'
                }
            </div>
            <div class="cart-item-details">
                <div class="cart-item-title">${item.product_name}</div>
                <div class="cart-item-price">$${item.product_price} each</div>
            </div>
            <div class="quantity-controls">
                <button class="quantity-btn" onclick="updateCartItem(${item.id}, ${item.quantity - 1})">-</button>
                <input type="text" class="quantity-input" value="${item.quantity}" readonly>
                <button class="quantity-btn" onclick="updateCartItem(${item.id}, ${item.quantity + 1})">+</button>
            </div>
            <button class="remove-item" onclick="removeFromCart(${item.id})">🗑️</button>
        </div>
    `).join('');

    const total = cart.reduce((sum, item) => sum + (item.product_price * item.quantity), 0);
    elements.cartTotal.textContent = total.toFixed(2);
}

async function updateCartItem(cartItemId, newQuantity) {
    if (newQuantity < 1) {
        removeFromCart(cartItemId);
        return;
    }

    try {
        await removeFromCart(cartItemId);
        const item = cart.find(i => i.id === cartItemId);
        if (item) {
            await apiRequest('/cart/', {
                method: 'POST',
                body: JSON.stringify({ 
                    product: item.product, 
                    quantity: newQuantity 
                })
            });
            await loadCart();
        }
    } catch (error) {
        alert('Failed to update cart: ' + error.message);
    }
}

async function removeFromCart(cartItemId) {
    try {
        await apiRequest(`/cart/${cartItemId}/`, {
            method: 'DELETE'
        });
        await loadCart();
    } catch (error) {
        alert('Failed to remove from cart: ' + error.message);
    }
}

async function checkout() {
    if (cart.length === 0) {
        alert('Your cart is empty!');
        return;
    }

    const shippingAddress = prompt('Enter shipping address:');
    if (!shippingAddress) return;

    try {
        await apiRequest('/orders/', {
            method: 'POST',
            body: JSON.stringify({ shipping_address: shippingAddress })
        });
        
        alert('Order placed successfully!');
        await loadCart();
        showProducts();
    } catch (error) {
        alert('Checkout failed: ' + error.message);
    }
}

// UI Functions
function showModal(modalId) {
    document.getElementById(modalId).style.display = 'block';
}

function hideModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

function showCart() {
    document.querySelector('.products-section').style.display = 'none';
    elements.cartSection.style.display = 'block';
}

function showProducts() {
    elements.cartSection.style.display = 'none';
    document.querySelector('.products-section').style.display = 'block';
}

window.addEventListener('click', function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = 'none';
    }
});