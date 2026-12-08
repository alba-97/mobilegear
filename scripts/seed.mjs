import bcrypt from "bcryptjs";
import productsJson from "./products.json" with { type: "json" };
import {
  connect,
  dbName,
  ensureDefaultVariants,
  ensureIndexes,
  clearCollections,
  syncCounters,
} from "./mongo-common.mjs";

const client = await connect();
const db = client.db(dbName());

function seqFactory() {
  const seq = {
    users: 0,
    products: 0,
    product_variants: 0,
    shipping_addresses: 0,
    orders: 0,
    order_events: 0,
    returns: 0,
    notifications: 0,
    addresses: 0,
    cart_items: 0,
    reviews: 0,
    wishlist_items: 0,
    coupons: 0,
  };
  return (collection) => {
    seq[collection] += 1;
    return seq[collection];
  };
}

try {
  await ensureIndexes(db);
  await clearCollections(db);

  const next = seqFactory();
  const stamp = "2026-01-15T12:00:00.000Z";

  const adminId = next("users");
  const userId = next("users");
  const users = [
    {
      _id: adminId,
      email: "admin@test.com",
      password: bcrypt.hashSync("admin123", 10),
      first_name: "Admin",
      last_name: "User",
      role: "admin",
      created_at: stamp,
      updated_at: stamp,
    },
    {
      _id: userId,
      email: "user@test.com",
      password: bcrypt.hashSync("user123", 10),
      first_name: "Regular",
      last_name: "User",
      role: "user",
      created_at: stamp,
      updated_at: stamp,
    },
  ];

  const urlToFile = new Map();
  for (const item of productsJson) {
    if (!urlToFile.has(item.img)) {
      const ext = item.img.includes("PNG") ? "png" : "jpg";
      urlToFile.set(item.img, `/products/p${urlToFile.size}.${ext}`);
    }
  }

  const products = [];
  const variants = [];
  const productIds = [];
  for (const item of productsJson) {
    const id = next("products");
    const description = item.description || `${item.name} - A quality product from ${item.brand}`;
    const img = urlToFile.get(item.img);
    const productVariants = [];
    const defaultName = productIds.length === 0 ? "Midnight Blue / 128GB" : "Default";
    const defaultVariantId = next("product_variants");
    productVariants.push({
      _id: defaultVariantId,
      product_id: id,
      name: defaultName,
      sku: `P${id}-DEFAULT`,
      price: item.price,
      stock: item.stock,
      img,
      active: true,
      created_at: stamp,
      updated_at: stamp,
    });
    if (productIds.length === 0) {
      // Give the first product two extra options so the manual two-variant check works.
      productVariants.push({
        _id: next("product_variants"),
        product_id: id,
        name: "Midnight Blue / 256GB",
        sku: `P${id}-BLUE-256`,
        price: Math.round((item.price + 49) * 100) / 100,
        stock: 4,
        img,
        active: true,
        created_at: stamp,
        updated_at: stamp,
      });
      productVariants.push({
        _id: next("product_variants"),
        product_id: id,
        name: "Graphite / 512GB",
        sku: `P${id}-GRAPHITE-512`,
        price: Math.round((item.price + 129) * 100) / 100,
        stock: 3,
        img,
        active: true,
        created_at: stamp,
        updated_at: stamp,
      });
    }
    variants.push(...productVariants);
    products.push({
      _id: id,
      name: item.name,
      description,
      price: item.price,
      category: item.category,
      stock: item.stock,
      img,
      created_at: stamp,
      updated_at: stamp,
    });
    productIds.push({
      id,
      price: item.price,
      name: item.name,
      defaultVariantId,
      defaultVariantLabel: defaultName,
      variants: productVariants,
    });
  }

  const addressId = next("shipping_addresses");
  const shippingAddresses = [
    {
      _id: addressId,
      street: "Main Street 123",
      city: "Springfield",
      state: "SP",
      zip_code: "10001",
      country: "USA",
      created_at: stamp,
      updated_at: stamp,
    },
  ];

  const orders = [
    {
      user: userId,
      guestEmail: "",
      items: [
        [0, 1],
        [6, 2],
      ],
      status: "completed",
      ref: "mock_pi_seed_a1_secret_mock",
      day: "2026-01-20T10:00:00.000Z",
    },
    {
      user: userId,
      guestEmail: "",
      items: [[9, 1]],
      status: "completed",
      ref: "mock_pi_seed_a2_secret_mock",
      day: "2026-02-02T10:00:00.000Z",
    },
    {
      user: userId,
      guestEmail: "",
      items: [[2, 1]],
      status: "pending",
      ref: "mock_pi_seed_a3_secret_mock",
      day: "2026-02-08T10:00:00.000Z",
    },
    {
      user: adminId,
      guestEmail: "",
      items: [[4, 1]],
      status: "completed",
      ref: "mock_pi_seed_b1_secret_mock",
      day: "2026-01-25T10:00:00.000Z",
    },
    {
      user: adminId,
      guestEmail: "",
      items: [[1, 1]],
      status: "processing",
      ref: "mock_pi_seed_b2_secret_mock",
      day: "2026-02-09T10:00:00.000Z",
    },
    {
      user: null,
      guestEmail: "guest@example.com",
      items: [[3, 1]],
      status: "completed",
      ref: "mock_pi_seed_guest_secret_mock",
      day: "2026-02-10T10:00:00.000Z",
    },
  ];

  const orderDocs = [];
  const cartItems = [];
  const orderEvents = [];
  for (const order of orders) {
    const total = order.items.reduce(
      (sum, [index, qty]) => sum + productIds[index].price * qty,
      0,
    );
    const orderId = next("orders");
    orderDocs.push({
      _id: orderId,
      user_id: order.user,
      status: order.status,
      total,
      payment_intent_id: order.ref,
      shipping_address_id: addressId,
      coupon_code: "",
      discount: 0,
      tracking_ref: "",
      shipping_method: "standard",
      shipping_cost: 0,
      guest_email: order.guestEmail,
      created_at: order.day,
      updated_at: order.day,
    });
    orderEvents.push({
      _id: next("order_events"),
      order_id: orderId,
      status: order.status === "pending" ? "pending" : "completed",
      note: "Order placed",
      created_at: order.day,
    });
    if (order.status !== "pending" && order.status !== "completed") {
      orderEvents.push({
        _id: next("order_events"),
        order_id: orderId,
        status: order.status,
        note: "Status updated by store",
        created_at: order.day,
      });
    }
    for (const [index, qty] of order.items) {
      const product = productIds[index];
      cartItems.push({
        _id: next("cart_items"),
        order_id: orderId,
        product_id: product.id,
        variant_id: product.defaultVariantId,
        variant_label: product.defaultVariantLabel,
        quantity: qty,
        price: product.price,
        created_at: order.day,
        updated_at: order.day,
      });
      const variant = product.variants.find((entry) => entry._id === product.defaultVariantId);
      variant.stock -= qty;
    }
  }

  // Mirror the seed's aggregate: product stock is the sum of its variant stock.
  for (const product of products) {
    const entry = productIds.find((item) => item.id === product._id);
    product.stock = entry.variants.reduce((sum, variant) => sum + variant.stock, 0);
    product.price = entry.variants[0].price;
  }

  const returns = [
    {
      _id: next("returns"),
      order_id: 1,
      user_id: userId,
      status: "approved",
      reason: "Charger arrived with a faulty cable",
      items: [
        {
          productId: productIds[6].id,
          productName: productIds[6].name,
          variantId: productIds[6].defaultVariantId,
          variantLabel: productIds[6].defaultVariantLabel,
          quantity: 1,
          price: productIds[6].price,
        },
      ],
      total_refund: productIds[6].price,
      created_at: "2026-02-04T10:00:00.000Z",
      updated_at: "2026-02-04T10:00:00.000Z",
    },
    {
      _id: next("returns"),
      order_id: 2,
      user_id: userId,
      status: "requested",
      reason: "Earbuds keep disconnecting on calls",
      items: [
        {
          productId: productIds[9].id,
          productName: productIds[9].name,
          variantId: productIds[9].defaultVariantId,
          variantLabel: productIds[9].defaultVariantLabel,
          quantity: 1,
          price: productIds[9].price,
        },
      ],
      total_refund: productIds[9].price,
      created_at: "2026-02-09T10:00:00.000Z",
      updated_at: "2026-02-09T10:00:00.000Z",
    },
  ];

  const seedReviews = [
    [0, userId, 5, "Battery for days", "Charges fast and the screen is superb outdoors.", "2026-01-28T10:00:00.000Z"],
    [0, adminId, 5, "Worth it", "Camera is consistent and the grip feels premium.", "2026-02-01T10:00:00.000Z"],
    [1, userId, 4, "Great value", "Solid performance for the price, speakers could be louder.", "2026-02-03T10:00:00.000Z"],
    [4, userId, 5, "Perfect for notes", "Stylus is precise and the display is easy on the eyes.", "2026-02-05T10:00:00.000Z"],
    [6, adminId, 4, "Fast charger", "Charges my laptop and phone at once, runs a bit warm.", "2026-02-06T10:00:00.000Z"],
  ];
  const reviews = seedReviews.map(([index, authorId, rating, title, body, day]) => ({
    _id: next("reviews"),
    product_id: productIds[index].id,
    user_id: authorId,
    rating,
    title,
    body,
    created_at: day,
    updated_at: day,
  }));

  const wishlistItems = [
    { user_id: userId, product_id: productIds[0].id },
    { user_id: userId, product_id: productIds[3].id },
    { user_id: adminId, product_id: productIds[5].id },
  ].map((entry) => ({
    _id: next("wishlist_items"),
    ...entry,
    created_at: stamp,
  }));

  const coupons = [
    { code: "WELCOME10", kind: "percent", value: 10, min_total: 0, starts_at: "2026-01-01T00:00:00.000Z", ends_at: "2027-01-01T00:00:00.000Z", max_uses: 0 },
    { code: "GEAR20", kind: "fixed", value: 20, min_total: 150, starts_at: "2026-01-01T00:00:00.000Z", ends_at: "2027-01-01T00:00:00.000Z", max_uses: 100 },
    { code: "FREESHIP", kind: "freeship", value: 1, min_total: 50, starts_at: "2026-01-01T00:00:00.000Z", ends_at: "2026-06-01T00:00:00.000Z", max_uses: 0 },
  ].map((entry) => ({
    _id: next("coupons"),
    ...entry,
    uses: 0,
    active: true,
    created_at: stamp,
    updated_at: stamp,
  }));

  const notifications = [
    { user_id: userId, kind: "order_placed", title: "Order #1 confirmed", body: "Total $997.00.", link: "/orders" },
    { user_id: userId, kind: "order_shipped", title: "Order #1 shipped", body: "Tracking MG-000001-TRK.", link: "/orders" },
    { user_id: adminId, kind: "stock_low", title: "Pulse Pro Max is low on stock", body: "Only 4 left in inventory.", link: "/admin/inventory" },
  ].map((entry) => ({
    _id: next("notifications"),
    ...entry,
    read_at: null,
    created_at: stamp,
  }));

  const addresses = [
    { user_id: userId, label: "Home", street: "Main Street 123", city: "Springfield", state: "SP", zip_code: "10001", country: "USA", is_default: true },
    { user_id: userId, label: "Work", street: "Industrial Ave 456", city: "Springfield", state: "SP", zip_code: "10002", country: "USA", is_default: false },
    { user_id: adminId, label: "HQ", street: "Admin Blvd 1", city: "Springfield", state: "SP", zip_code: "10001", country: "USA", is_default: true },
  ].map((entry) => ({
    _id: next("addresses"),
    ...entry,
    created_at: stamp,
    updated_at: stamp,
  }));

  await db.collection("users").insertMany(users);
  await db.collection("products").insertMany(products);
  await db.collection("product_variants").insertMany(variants);
  await db.collection("shipping_addresses").insertMany(shippingAddresses);
  await db.collection("orders").insertMany(orderDocs);
  await db.collection("cart_items").insertMany(cartItems);
  await db.collection("order_events").insertMany(orderEvents);
  await db.collection("returns").insertMany(returns);
  await db.collection("reviews").insertMany(reviews);
  await db.collection("wishlist_items").insertMany(wishlistItems);
  await db.collection("coupons").insertMany(coupons);
  await db.collection("notifications").insertMany(notifications);
  await db.collection("addresses").insertMany(addresses);

  await ensureDefaultVariants(db);
  await syncCounters(db);

  console.log(
    `Seeded ${dbName()} with 2 users, ${products.length} products, ${orderDocs.length} orders.`,
  );
  console.log("Login admin@test.com / admin123");
  console.log("Login user@test.com / user123");
} finally {
  await client.close();
}
