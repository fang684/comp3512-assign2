/* Gets products from localStorage cache, or fetches them from the API */
export async function getProducts() 
{
    const storedData = localStorage.getItem('products');
    
    if (storedData) {        // truthy: a string was found
      return JSON.parse(storedData);
    }
    
    // Nothing cached, so fetch from the API
    const response = await fetch(`https://dummyjson.com/products?limit=100`);

    if (!response.ok) {   // Verify the HTTP request first
        throw new Error(`Failed to fetch products: ${response.status}`);
    }
    // Parse the JSON response body and extract the nested 'products' array
    const data = await response.json();
    const products = data.products; 

    // Convert the array to string to cache it in localStorage for next time
    localStorage.setItem('products', JSON.stringify(products));
    return products;
}


async function getProductById(id)
{
    const response = await fetch(`https://dummyjson.com/products/${id}`);

    if (!response.ok){
        throw new Error(`Failed to fetch products: ${response.status}`);
    }
     
    // Parse the JSON response body for the single product
    const data = await response.json();
    return data;
}


/* Toast & Helpers section */

let toastTimer = null;

/* Shows a temporary toast notification in the bottom-right corner */
function showToast(message)
{
    const toast = document.querySelector('#toast');

    if (toast == null)
    {
        return;
    }

    toast.textContent = message;
    toast.classList.add('show');

    // Reset timer on quick clicks
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() =>
    {
        toast.classList.remove('show');
    }, 3000);
}

/* Turns a numeric rating into filled and empty stars */
function formatStars(rating)
{
    const rounded = Math.round(rating);
    let stars = '';

    for (let i = 1; i <= 5; i++)
    {
        stars += (i <= rounded) ? '★' : '☆';
    }

    return stars;
}


/* CART functionality section */

// Constant for cart key
const CART_KEY = 'cart';

// Keep shipping choices
let selectedShipping = 'standard';
let selectedDestination = 'canada';


function getCart()
{
    const storedCart = localStorage.getItem(CART_KEY);

    if (storedCart) // truthy
    {
        return JSON.parse(storedCart);
    }
    return [];
}

function saveCart(storedCart)
{
    localStorage.setItem(CART_KEY, JSON.stringify(storedCart));
}

 
/* Adds a product to the cart or increases its quantity */
function addToCart(product, quantity)
{
    const cart = getCart();
    const qty = parseInt(quantity, 10);

    // Check if product is already in cart
    const existingItem = cart.find(item => item.id === product.id);

    if (existingItem)
    {
        existingItem.quantity += qty;
    }
    else
    {
        cart.push({
            id: product.id,
            title: product.title,
            price: product.price,
            thumbnail: product.thumbnail,
            quantity: qty
        });
    }

    saveCart(cart);
    updateCartCount();
    showToast(`Added "${product.title}" to cart!`);
}

/* Updates the cart count badge in the header */
function updateCartCount()
{
    const cartCount = document.querySelector('#cart-count');

    if (cartCount == null)
    {
        return;
    }

    const cart = getCart();
    let totalCount = 0;

    // Add up the quantity of every item in the cart
    for (const item of cart)
    {
        totalCount += item.quantity;
    }

    cartCount.textContent = totalCount;
}

/* Removes a single item from the cart by its id */
function removeFromCart(id)
{
    const cart = getCart();

    // Keep every item except the one with the matching id
    const updatedCart = cart.filter(item => item.id !== id);

    saveCart(updatedCart);
    updateCartCount();
    renderCartView();
}

/* Updates the quantity of an item in the cart */
function updateCartQuantity(id, newQuantity)
{
    const qty = parseInt(newQuantity, 10);

    // Removes item if quantity is invalid
    if (isNaN(qty) || qty <= 0)
    {
        removeFromCart(id);
        return;
    }

    const cart = getCart();
    const item = cart.find(item => item.id === id);

    if (item)
    {
        item.quantity = qty;
        saveCart(cart);
        updateCartCount();
        renderCartView();
    }
}

/* Empties the entire cart */
function clearCart()
{
    saveCart([]);
    updateCartCount();
    renderCartView();
}

/* Calculates shipping cost based on merchandise total, method and destination */
function calculateShipping(merchandise, method, destination)
{
    // Free shipping if cart is empty or merchandise is over $500
    if (merchandise === 0 || merchandise > 500)
    {
        return 0;
    }

    const rates = {
        standard: { canada: 10, us: 15, international: 20 },
        express:  { canada: 25, us: 25, international: 30 },
        priority: { canada: 35, us: 50, international: 50 }
    };

    return rates[method][destination];
}




// The About dialog, found once and reused by openAbout() and closeAbout()
const aboutDialog = document.querySelector('#about-dialog');
// Map data-action to functions
// (a table avoids a long if / else if chain as more actions are added)
const NAV_ACTIONS = {
    'open-about': openAbout,
    'close-about': closeAbout
};


let allProducts = [];
let heroProducts = [];
let heroIndex = 0;

// DOM CONTENT LOADED
// (async) Runs once the HTML finishes loading. Marked async so we can await getProducts(Assignment 2)
document.addEventListener('DOMContentLoaded', async() =>
{
    // Load the saved cart count right away
    updateCartCount();

    const resultsContainer = document.querySelector('#results');
    allProducts = await getProducts();

    // Fill category checkboxes, default A-Z browse grid, hero slider, and featured products
    populateCategories(allProducts);
    applyFilters();
    setupHeroSlider(allProducts);
    renderFeaturedProducts(allProducts);

    // Filter sidebar listeners
    const filterSidebar = document.querySelector('#filter');
    filterSidebar.addEventListener('input', (event) =>
    {
        // Auto-check the box when typing into Name or Price
        if (event.target.id === 'search-input')
        {
            document.querySelector('#name-check').checked = (event.target.value.trim() !== '');
        }
        else if (event.target.id === 'price-under')
        {
            document.querySelector('#price-under-check').checked = (event.target.value !== '');
        }
        else if (event.target.id === 'price-over')
        {
            document.querySelector('#price-over-check').checked = (event.target.value !== '');
        }

        applyFilters();
    });

    filterSidebar.addEventListener('change', applyFilters);

    // Sort dropdown listener (does not reset active filters)
    document.querySelector('#sort-select').addEventListener('change', applyFilters);

    // Clear All button
    document.querySelector('#clear-filters').addEventListener('click', () =>
    {
        document.querySelector('#search-input').value = '';
        document.querySelector('#price-under').value = '';
        document.querySelector('#price-over').value = '';

        const checkboxes = filterSidebar.querySelectorAll('input[type="checkbox"]');
        for (const box of checkboxes)
        {
            box.checked = false;
        }

        applyFilters();
    });

    // Listen for clicks on the results container
    resultsContainer.addEventListener('click', handleCardClick);
    // Listen for clicks on featured product cards
    document.querySelector('#featured-results').addEventListener('click', handleCardClick);

    // Listen for clicks anywhere on the page: menu, logo and About dialog buttons
    document.addEventListener('click', handleNavClick);
});


/* Sets up the Home page hero product slideshow */
function setupHeroSlider(products)
{
    // Top 5 rated products for slideshow
    heroProducts = [...products].sort((a, b) => b.rating - a.rating).slice(0, 5);
    heroIndex = 0;

    renderHeroSlide();

    document.querySelector('#hero-prev').addEventListener('click', () =>
    {
        heroIndex = (heroIndex - 1 + heroProducts.length) % heroProducts.length;
        renderHeroSlide();
    });

    document.querySelector('#hero-next').addEventListener('click', () =>
    {
        heroIndex = (heroIndex + 1) % heroProducts.length;
        renderHeroSlide();
    });
}

/* Displays the current product inside the Home hero slideshow */
function renderHeroSlide()
{
    const slide = document.querySelector('#hero-slide');
    slide.replaceChildren();

    const product = heroProducts[heroIndex];
    if (!product)
    {
        return;
    }

    const img = document.createElement('img');
    img.className = 'hero-slide-img';
    img.src = product.images[0] || product.thumbnail;
    img.alt = product.title;

    const title = document.createElement('h3');
    title.className = 'hero-slide-title';
    title.textContent = product.title;

    const price = document.createElement('p');
    price.className = 'hero-slide-price';
    price.textContent = `$${product.price.toFixed(2)}`;

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className = 'hero-slide-btn';
    viewBtn.textContent = 'View Product';

    // Open the single product view when clicking the image or button
    const openHeroProduct = async () =>
    {
        const fullProduct = await getProductById(product.id);
        renderProductView(fullProduct);
        showView('product');
    };

    img.addEventListener('click', openHeroProduct);
    viewBtn.addEventListener('click', openHeroProduct);

    slide.append(img, title, price, viewBtn);
}

/* Displays a list of product cards in the Browse grid */
function renderProducts(productList)
{
    const resultsContainer = document.querySelector('#results');
    const resultsCount = document.querySelector('#results-count');
    resultsContainer.replaceChildren();

    if (resultsCount != null)
    {
        resultsCount.textContent = productList.length;
    }

    if (productList.length === 0)
    {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'no-results';
        emptyMsg.textContent = 'No products match your selected filters.';
        resultsContainer.appendChild(emptyMsg);
        return;
    }

    for (const product of productList)
    {
        const card = createProductCard(product);
        resultsContainer.appendChild(card);
    }
}

/* Displays the top highest-rated products on the Home page (featured products) */
function renderFeaturedProducts(products)
{
    const featuredContainer = document.querySelector('#featured-results');
    featuredContainer.replaceChildren();

    // Copy the array so sorting doesn't change allProducts
    const topRated = [...products].sort((a, b) => b.rating - a.rating).slice(0, 4);

    for (const product of topRated)
    {
        const card = createProductCard(product);
        featuredContainer.appendChild(card);
    }
}


/* Fills the Category accordion with unique categories using a Set */
function populateCategories(products)
{
    const categoryList = document.querySelector('#category-list');
    categoryList.replaceChildren();

    const categorySet = new Set();

    for (const product of products)
    {
        categorySet.add(product.category);
    }

    const categories = [...categorySet].sort();

    for (const category of categories)
    {
        const label = document.createElement('label');
        label.className = 'filter-option';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.name = 'category';
        checkbox.value = category;

        const span = document.createElement('span');
        span.textContent = category;

        label.append(checkbox, span);
        categoryList.appendChild(label);
    }
}

/* Filters and sorts the product list based on the Browse sidebar controls */
function applyFilters()
{
    const useName = document.querySelector('#name-check').checked;
    const searchText = document.querySelector('#search-input').value.trim().toLowerCase();

    const checkedCategories = [...document.querySelectorAll('input[name="category"]:checked')]
        .map(box => box.value);

    const checkedRatings = [...document.querySelectorAll('input[name="rating"]:checked')]
        .map(box => parseInt(box.value, 10));

    const useUnder = document.querySelector('#price-under-check').checked;
    const underVal = parseFloat(document.querySelector('#price-under').value);

    const useOver = document.querySelector('#price-over-check').checked;
    const overVal = parseFloat(document.querySelector('#price-over').value);

    const sortBy = document.querySelector('#sort-select').value;

    // Combine filter sections with AND
    const filtered = allProducts.filter(product =>
    {
        if (useName && searchText !== '')
        {
            if (!product.title.toLowerCase().includes(searchText))
            {
                return false;
            }
        }

        if (checkedCategories.length > 0)
        {
            if (!checkedCategories.includes(product.category))
            {
                return false;
            }
        }

        if (checkedRatings.length > 0)
        {
            const roundedStars = Math.round(product.rating);
            if (!checkedRatings.includes(roundedStars))
            {
                return false;
            }
        }

        if (useUnder && !isNaN(underVal))
        {
            if (product.price >= underVal)
            {
                return false;
            }
        }

        if (useOver && !isNaN(overVal))
        {
            if (product.price <= overVal)
            {
                return false;
            }
        }

        return true;
    });

    // Sort the filtered array without resetting filters
    if (sortBy === 'title-asc')
    {
        filtered.sort((a, b) => a.title.localeCompare(b.title));
    }
    else if (sortBy === 'price-asc')
    {
        filtered.sort((a, b) => a.price - b.price);
    }
    else if (sortBy === 'price-desc')
    {
        filtered.sort((a, b) => b.price - a.price);
    }
    else if (sortBy === 'category-asc')
    {
        filtered.sort((a, b) => a.category.localeCompare(b.category));
    }

    renderProducts(filtered);

    // Only show Clear All when at least one filter or search is active
    const hasFilters =
        useName ||
        searchText !== '' ||
        checkedCategories.length > 0 ||
        checkedRatings.length > 0 ||
        useUnder ||
        useOver;

    document.querySelector('#clear-filters').hidden = !hasFilters;
}




/** Creates the HTML elements for a single product card. */
function createProductCard(product) 
{
    const card = document.createElement('article');
    card.className = 'card';
    card.title = product.title; /*shows full name when hovered*/
    
    // Create thumbnail button wrapper
    const thumbBtn = document.createElement('button');
    thumbBtn.type = 'button';
    thumbBtn.className = 'thumb-button';
    thumbBtn.dataset.action = 'view';
    thumbBtn.dataset.id = product.id;
    
    // Create image
    const img = document.createElement('img');
    img.className = 'thumb-image';
    img.src = product.thumbnail;
    img.alt = product.title;
    img.loading = 'lazy';
    
    // Handle broken images by adding the missing class
    img.addEventListener('error', () => 
    {
        thumbBtn.classList.add('thumb-button--missing');
    }, { once: true });
    
    thumbBtn.appendChild(img);
    
    //footer
    const footer = document.createElement('div');
    footer.className = 'card-footer';
    
    //text container
    const textContainer = document.createElement('div');
    textContainer.className = 'card-text';
    
    //title (also clickable to open single product view)
    const title = document.createElement('h2');
    title.className = 'card-title';
    title.textContent = product.title;
    title.title = product.title;
    title.dataset.action = 'view';
    title.dataset.id = product.id;
    
    //price
    const price = document.createElement('p');
    price.className = 'card-price';
    price.textContent = "$" + product.price.toFixed(2);
    
    textContainer.appendChild(title);
    textContainer.appendChild(price);
    
    // Add to Cart button
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'add-button';
    addBtn.textContent = '+';
    addBtn.dataset.action = 'add';
    addBtn.dataset.id = product.id;
    addBtn.dataset.title = product.title;
    
    footer.appendChild(textContainer);
    footer.appendChild(addBtn);
    
    card.appendChild(thumbBtn);
    card.appendChild(footer);
    
    return card;
}

/* Handles clicks on product cards, async in order to wait for getProductById() */
async function handleCardClick(event) 
{
    // Find the closest element with a data action attribute
    const actionElement = event.target.closest('[data-action]');
    
    if (actionElement != null) 
    {
        const action = actionElement.dataset.action;
        
        // Fetch the full product details and switch to the single product view
        if (action === 'view') 
        {
            const product = await getProductById(actionElement.dataset.id);
            renderProductView(product);
            showView(`product`);
        }
        // Check if Add to Cart button was clicked
        else if (action === 'add') 
        {
            const product = await getProductById(actionElement.dataset.id);
            addToCart(product, 1);
        }
    }
}

/* Builds and displays the single product view */
function renderProductView(product)
{
    const viewProduct = document.querySelector("#view-product");
    viewProduct.replaceChildren();

    // Create layout wrappers
    const layout = document.createElement("div");
    const infoColumn = document.createElement("div");

    layout.classList.add("product-layout");
    infoColumn.classList.add("product-info");

    // Create main product elements
    const backBtn = document.createElement("button");
    const breadcrumb = document.createElement("p");
    const image = document.createElement("img");
    const title = document.createElement("h1");
    const price = document.createElement("p");
    const description = document.createElement("p");
    const rating = document.createElement("p");
    const stock = document.createElement("p");
    const brand = document.createElement("p");
    const status = document.createElement("span");
    const category = document.createElement("p");
    const tags = document.createElement("div");

    // Add classes to main elements
    backBtn.classList.add("back-btn");
    breadcrumb.classList.add("product-breadcrumb");
    image.classList.add("product-image");
    title.classList.add("product-title");
    price.classList.add("product-price");
    description.classList.add("product-description");
    rating.classList.add("product-rating");
    stock.classList.add("product-stock");
    brand.classList.add("product-brand");
    status.classList.add("product-status", product.stock > 0 ? "in-stock" : "out-of-stock");
    category.classList.add("product-category");
    tags.classList.add("product-tags");

    // Fill in main product details
    backBtn.type = "button";
    backBtn.textContent = "← Back to Browse";
    backBtn.addEventListener("click", () => {
        showView("browse");
    });

    breadcrumb.textContent = `Home > ${product.category} > ${product.title}`;
    image.src = product.images[0];
    image.alt = product.title;
    title.textContent = product.title;
    price.textContent = "$" + product.price.toFixed(2);
    description.textContent = product.description;

    // SKU + star rating
    rating.textContent = `SKU: ${product.sku}  |  `;
    const ratingStars = document.createElement("span");
    ratingStars.classList.add("stars");
    ratingStars.textContent = formatStars(product.rating);
    const ratingScore = document.createElement("span");
    ratingScore.textContent = ` (${product.rating.toFixed(1)})`;
    rating.append(ratingStars, ratingScore);

    stock.textContent = `Stock: ${product.stock} available`;
    brand.textContent = `Brand: ${product.brand || "N/A"}`;
    status.textContent = product.stock > 0 ? product.availabilityStatus : "Out of Stock";
    category.textContent = `Category: ${product.category}`;

    // Display tags as pills
    if (Array.isArray(product.tags))
    {
        for (const tag of product.tags)
        {
            const pill = document.createElement("span");
            pill.classList.add("tag-pill");
            pill.textContent = tag;
            tags.appendChild(pill);
        }
    }

    // Create quantity dropdown and Add to Cart button
    const controls = document.createElement("div");
    controls.classList.add("product-controls");

    const qtyLabel = document.createElement("label");
    qtyLabel.textContent = "Quantity";
    qtyLabel.htmlFor = "product-qty";

    // Quantity dropdown
    const qtySelect = document.createElement("select");
    qtySelect.id = "product-qty";
    qtySelect.classList.add("product-qty");

    // Show up to 10 options or less if stock is lower than 10
    const maxQty = Math.min(product.stock, 10);

    for (let i = 1; i <= maxQty; i++)
    {
        const option = document.createElement("option");
        option.value = i;
        option.textContent = i;
        qtySelect.appendChild(option);
    }

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.classList.add("product-add-btn");
    addBtn.textContent = "+ Add to Cart";
    addBtn.disabled = (product.stock <= 0);
    addBtn.dataset.action = "add";
    addBtn.dataset.id = product.id;
    addBtn.dataset.title = product.title;

    // Add to cart button listener
    addBtn.addEventListener("click", () =>
    {
        addToCart(product, qtySelect.value);
    });

    controls.append(qtyLabel, qtySelect, addBtn);

    // Put right-column items together
    infoColumn.append(title, price, rating, status, tags, brand, category, stock, description, controls);

    // Put left image and right info into layout
    layout.append(image, infoColumn);

    // Put breadcrumb and main layout into view
    viewProduct.append(backBtn, breadcrumb, layout);


    /* Tabs section for Specifications and Customer Reviews */
    const tabsSection = document.createElement("section");
    tabsSection.classList.add("product-tabs");

    const tabButtons = document.createElement("div");
    tabButtons.classList.add("tab-buttons");

    const specsTabBtn = document.createElement("button");
    specsTabBtn.type = "button";
    specsTabBtn.classList.add("tab-btn", "active");
    specsTabBtn.textContent = "Specifications";

    const reviewCount = Array.isArray(product.reviews) ? product.reviews.length : 0;
    const reviewsTabBtn = document.createElement("button");
    reviewsTabBtn.type = "button";
    reviewsTabBtn.classList.add("tab-btn");
    reviewsTabBtn.textContent = `Reviews (${reviewCount})`;

    tabButtons.append(specsTabBtn, reviewsTabBtn);

    // Specifications panel
    const specsSection = document.createElement("div");
    specsSection.classList.add("tab-panel");

    const specsList = document.createElement("ul");
    specsList.classList.add("specs-list");

    // Create Spec items
    const productCode = document.createElement("li");
    const weight = document.createElement("li");
    const dimensions = document.createElement("li");
    const warranty = document.createElement("li");
    const shipping = document.createElement("li");
    const returnPolicy = document.createElement("li");

    // Fill in spec details (with units)
    productCode.textContent = `Product Code: ${product.sku}`;
    weight.textContent = `Weight: ${product.weight} kg`;
    dimensions.textContent = `Dimensions: ${product.dimensions.width} x ${product.dimensions.height} x ${product.dimensions.depth} cm`;
    warranty.textContent = `Warranty: ${product.warrantyInformation}`;
    shipping.textContent = `Shipping: ${product.shippingInformation}`;
    returnPolicy.textContent = `Return Policy: ${product.returnPolicy}`;

    specsList.append(productCode, weight, dimensions, warranty, shipping, returnPolicy);
    specsSection.appendChild(specsList);

    // Reviews panel (scrollable list)
    const reviewsSection = document.createElement("div");
    reviewsSection.classList.add("tab-panel", "reviews-scroll");
    reviewsSection.hidden = true;

    if (reviewCount > 0)
    {
        for (const review of product.reviews)
        {
            const reviewCard = document.createElement("div");
            reviewCard.classList.add("review-card");

            const reviewHeader = document.createElement("div");
            reviewHeader.classList.add("review-header");

            const reviewer = document.createElement("span");
            reviewer.classList.add("review-author");
            reviewer.textContent = review.reviewerName;

            const reviewDate = document.createElement("span");
            reviewDate.classList.add("review-date");
            reviewDate.textContent = new Date(review.date).toLocaleDateString();

            reviewHeader.append(reviewer, reviewDate);

            const reviewStars = document.createElement("p");
            reviewStars.classList.add("review-stars", "stars");
            reviewStars.textContent = formatStars(review.rating);

            const comment = document.createElement("p");
            comment.classList.add("review-comment");
            comment.textContent = review.comment;

            reviewCard.append(reviewHeader, reviewStars, comment);
            reviewsSection.appendChild(reviewCard);
        }
    }
    else
    {
        const noReviews = document.createElement("p");
        noReviews.textContent = "No customer reviews yet.";
        reviewsSection.appendChild(noReviews);
    }

    // Tab switching listeners
    specsTabBtn.addEventListener("click", () =>
    {
        specsTabBtn.classList.add("active");
        reviewsTabBtn.classList.remove("active");
        specsSection.hidden = false;
        reviewsSection.hidden = true;
    });

    reviewsTabBtn.addEventListener("click", () =>
    {
        reviewsTabBtn.classList.add("active");
        specsTabBtn.classList.remove("active");
        reviewsSection.hidden = false;
        specsSection.hidden = true;
    });

    tabsSection.append(tabButtons, specsSection, reviewsSection);
    viewProduct.appendChild(tabsSection);
}


/**Cart view elements **/

/* Helper to create one label + amount row inside the cart summary */
function createSummaryRow(labelText, amountText, extraClass = '')
{
    const row = document.createElement('div');
    row.className = `summary-row ${extraClass}`.trim();

    const label = document.createElement('span');
    label.textContent = labelText;

    const amount = document.createElement('span');
    amount.textContent = amountText;

    row.append(label, amount);
    return row;
}

/* Builds and displays the shopping cart view */
function renderCartView()
{
    const viewCart = document.querySelector('#view-cart');
    viewCart.replaceChildren();

    // Heading
    const heading = document.createElement('h1');
    heading.textContent = 'Shopping Cart';
    viewCart.appendChild(heading);

    const cart = getCart();
    const isEmpty = (cart.length === 0);
    let merchandise = 0;

    // Empty cart state (still show disabled shipping + checkout below)
    if (isEmpty)
    {
        const emptyMsg = document.createElement('p');
        emptyMsg.classList.add('cart-empty');
        emptyMsg.textContent = 'Your cart is empty.';

        const browseBtn = document.createElement('button');
        browseBtn.type = 'button';
        browseBtn.classList.add('back-btn');
        browseBtn.textContent = 'Browse Products';
        browseBtn.addEventListener('click', () =>
        {
            showView('browse');
        });

        viewCart.append(emptyMsg, browseBtn);
    }
    else
    {
        // Container for all cart items
        const cartList = document.createElement('div');
        cartList.classList.add('cart-list');

        for (const item of cart)
        {
            const itemSubtotal = item.price * item.quantity;
            merchandise += itemSubtotal;

            // Row wrapper for one cart item
            const itemRow = document.createElement('div');
            itemRow.classList.add('cart-item');

            // Product thumbnail
            const img = document.createElement('img');
            img.classList.add('cart-item-img');
            img.src = item.thumbnail;
            img.alt = item.title;

            // Title and unit price
            const infoDiv = document.createElement('div');
            infoDiv.classList.add('cart-item-info');

            const title = document.createElement('h2');
            title.classList.add('cart-item-title');
            title.textContent = item.title;

            const price = document.createElement('p');
            price.classList.add('cart-item-price');
            price.textContent = `$${item.price.toFixed(2)} each`;

            infoDiv.append(title, price);

            // Quantity dropdown
            const qtySelect = document.createElement('select');
            qtySelect.classList.add('cart-item-qty');

            // Go up to 10, which can go higher if the cart already has more than 10
            const maxQty = Math.max(10, item.quantity);

            for (let i = 1; i <= maxQty; i++)
            {
                const option = document.createElement('option');
                option.value = i;
                option.textContent = i;
                qtySelect.appendChild(option);
            }

            // Set the dropdown to the item's current quantity
            qtySelect.value = item.quantity;

            qtySelect.addEventListener('change', () =>
            {
                updateCartQuantity(item.id, qtySelect.value);
            });

            // Item subtotal
            const subtotal = document.createElement('p');
            subtotal.classList.add('cart-item-subtotal');
            subtotal.textContent = `$${itemSubtotal.toFixed(2)}`;

            // Remove button
            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.classList.add('cart-remove-btn');
            removeBtn.textContent = 'Remove';
            removeBtn.addEventListener('click', () =>
            {
                removeFromCart(item.id);
            });

            itemRow.append(img, infoDiv, qtySelect, subtotal, removeBtn);
            cartList.appendChild(itemRow);
        }

        viewCart.appendChild(cartList);
    }

    // Calculate shipping, tax (5% only if Canada), and grand total
    const shippingCost = calculateShipping(merchandise, selectedShipping, selectedDestination);
    const tax = (selectedDestination === 'canada') ? merchandise * 0.05 : 0;
    const grandTotal = merchandise + shippingCost + tax;

    // Bottom two-column layout: Shipping options + Summary
    const cartBottom = document.createElement('div');
    cartBottom.classList.add('cart-bottom');

    // Shipping box
    const shippingBox = document.createElement('div');
    shippingBox.classList.add('cart-shipping');

    const shippingHeading = document.createElement('h2');
    shippingHeading.textContent = 'Shipping';

    const methodLabel = document.createElement('label');
    methodLabel.textContent = 'Shipping Method';
    methodLabel.htmlFor = 'shipping-method';

    const methodSelect = document.createElement('select');
    methodSelect.id = 'shipping-method';
    methodSelect.disabled = isEmpty;

    const methods = [
        { value: 'standard', label: 'Standard' },
        { value: 'express',  label: 'Express' },
        { value: 'priority', label: 'Priority' }
    ];

    for (const m of methods)
    {
        const opt = document.createElement('option');
        opt.value = m.value;
        opt.textContent = m.label;
        opt.selected = (m.value === selectedShipping);
        methodSelect.appendChild(opt);
    }

    methodSelect.addEventListener('change', () =>
    {
        selectedShipping = methodSelect.value;
        renderCartView();
    });

    const destLabel = document.createElement('label');
    destLabel.textContent = 'Destination';
    destLabel.htmlFor = 'shipping-destination';

    const destSelect = document.createElement('select');
    destSelect.id = 'shipping-destination';
    destSelect.disabled = isEmpty;

    const destinations = [
        { value: 'canada',        label: 'Canada' },
        { value: 'us',            label: 'United States' },
        { value: 'international', label: 'International' }
    ];

    for (const d of destinations)
    {
        const opt = document.createElement('option');
        opt.value = d.value;
        opt.textContent = d.label;
        opt.selected = (d.value === selectedDestination);
        destSelect.appendChild(opt);
    }

    destSelect.addEventListener('change', () =>
    {
        selectedDestination = destSelect.value;
        renderCartView();
    });

    shippingBox.append(shippingHeading, methodLabel, methodSelect, destLabel, destSelect);

    // Cart summary box
    const summary = document.createElement('div');
    summary.classList.add('cart-summary');

    const summaryHeading = document.createElement('h2');
    summaryHeading.textContent = 'Summary';

    const merchRow = createSummaryRow('Merchandise', `$${merchandise.toFixed(2)}`);
    const shipRow  = createSummaryRow('Shipping', `$${shippingCost.toFixed(2)}`);
    const taxRow   = createSummaryRow('Tax', `$${tax.toFixed(2)}`);
    const totalRow = createSummaryRow('Total', `$${grandTotal.toFixed(2)}`, 'cart-total');

    const actionsDiv = document.createElement('div');
    actionsDiv.classList.add('cart-actions');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.classList.add('cart-clear-btn');
    clearBtn.textContent = 'Clear Cart';
    clearBtn.disabled = isEmpty;
    clearBtn.addEventListener('click', () =>
    {
        clearCart();
    });

    const checkoutBtn = document.createElement('button');
    checkoutBtn.type = 'button';
    checkoutBtn.classList.add('cart-checkout-btn');
    checkoutBtn.textContent = 'Checkout';
    checkoutBtn.disabled = isEmpty;
    checkoutBtn.addEventListener('click', () =>
    {
        saveCart([]);
        updateCartCount();
        showToast(`Order placed! Total: $${grandTotal.toFixed(2)}`);
        showView('home');
    });

    actionsDiv.append(clearBtn, checkoutBtn);
    summary.append(summaryHeading, merchRow, shipRow, taxRow, totalRow, actionsDiv);

    cartBottom.append(shippingBox, summary);
    viewCart.appendChild(cartBottom);
}


/** Handles clicks on anything that changes the view or opens/closes the About dialog. */
function handleNavClick(event)
{
    // Menu buttons and the logo carry a data-view attribute (such as "browse")
    const viewElement = event.target.closest('[data-view]');

    if (viewElement != null)
    {
        showView(viewElement.dataset.view);
        return;
    }

    // Everything else we handle here carries a data-action attribute
    const actionElement = event.target.closest('[data-action]');

    if (actionElement != null)
    {
        // Look the action up in the table above
        const handler = NAV_ACTIONS[actionElement.dataset.action];

        // Actions not in the table (like the cards' own view/add) are ignored here
        if (handler != null)
        {
            handler();
        }
    }
}

/** Shows the view with the given name (e.g. "home") and hides all the others. */
function showView(viewName)
{
    // Containers are named "view-" + the view name, e.g. #view-home
    const target = document.querySelector('#view-' + viewName);

    // Do nothing if there is no such view, so we never hide everything
    if (target == null)
    {
        return;
    }

    // Hide every view except the one that was asked for
    const views = document.querySelectorAll('.view');

    for (const view of views)
    {
        view.hidden = (view !== target);
    }

    // Build the cart view whenever the user switches to it
    if (viewName === 'cart')
    {
        renderCartView();
    }

    // Start the new view at the top of the page
    window.scrollTo(0, 0);
}
/** Opens the About dialog as a modal (dims the page behind it). */
function openAbout()
{
    aboutDialog.showModal();
}

/** Closes the About dialog. */
function closeAbout()
{
    aboutDialog.close();
}
