require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/userModel');
const Category = require('../models/categoryModel');
const Product = require('../models/productModel');

const SAMPLE_CATEGORIES = [
  {
    name: 'Notebooks',
    description: 'Thread-bound journals, dot-grid pads, and daily planners built for fountain pens.',
  },
  {
    name: 'Writing Tools',
    description: 'Refillable gel pens, mechanical pencils, brass sharpeners, and archival ink.',
  },
  {
    name: 'Desk Organizers',
    description: 'Minimal trays, wooden pen cups, and clips to keep work surfaces uncluttered.',
  },
  {
    name: 'Paper & Cards',
    description: 'Heavyweight index cards, drafting sheets, and matte sticky notes for quick capture.',
  },
];

const SAMPLE_PRODUCTS = [
  {
    name: 'A5 Dot-Grid Linen Notebook',
    description: '192 pages of 100 GSM ivory paper with lay-flat binding and ribbon bookmark.',
    price: 540,
    stock: 28,
    category: 'Notebooks',
    imageUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Softcover Pocket Field Pad',
    description: 'Stitched 64-page ruled memo books sold as a handy travel pair.',
    price: 290,
    stock: 4,
    category: 'Notebooks',
    imageUrl: 'https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Matte Black Fountain Pen (Fine)',
    description: 'Balanced aluminum barrel with a smooth stainless nib and refill converter.',
    price: 1250,
    stock: 15,
    category: 'Writing Tools',
    imageUrl: 'https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Drafting Pencil 0.5 mm',
    description: 'Knurled steel grip mechanical pencil with lead-grade indicator window.',
    price: 380,
    stock: 34,
    category: 'Writing Tools',
    imageUrl: 'https://images.unsplash.com/photo-1560421683-6856ea585c78?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Walnut Desk Pen Tray',
    description: 'Solid oil-finished tray sized for everyday pens, eraser, and brass ruler.',
    price: 890,
    stock: 11,
    category: 'Desk Organizers',
    imageUrl: 'https://images.unsplash.com/photo-1456735190827-d1262f71b8a3?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Steel Mesh Document Holder',
    description: 'Powder-coated desk organizer for folders, clipboards, and loose sheets.',
    price: 699,
    stock: 18,
    category: 'Desk Organizers',
    imageUrl: 'https://images.unsplash.com/photo-1586075010923-2dd4570fb338?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Cotton Index Card Set (100 pcs)',
    description: '300 GSM unruled study and project cards stored in a reusable kraft box.',
    price: 320,
    stock: 42,
    category: 'Paper & Cards',
    imageUrl: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Pastel Grid Sticky Notes Pack',
    description: 'Four low-glare memo pads with clean adhesive strips that leave no residue.',
    price: 245,
    stock: 3,
    category: 'Paper & Cards',
    imageUrl: 'https://images.unsplash.com/photo-1501504905252-473c47e087f8?auto=format&fit=crop&w=800&q=80',
  },
];

async function seedDatabase() {
  const adminUsername = (process.env.ADMIN_USERNAME || '').trim();
  const adminPassword = process.env.ADMIN_PASSWORD || '';

  if (!adminUsername || !adminPassword) {
    throw new Error('ADMIN_USERNAME and ADMIN_PASSWORD must be set in .env before running data/data.js.');
  }

  await connectDB();

  // 1. Ensure admin account exists (safe to run multiple times)
  let adminUser = await User.findOne({ username: adminUsername });
  if (!adminUser) {
    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    adminUser = await User.create({
      username: adminUsername,
      password: hashedPassword,
      role: 'admin',
      products: [],
    });
    console.log(`Created admin user: ${adminUsername}`);
  } else {
    if (adminUser.role !== 'admin') {
      adminUser.role = 'admin';
      await adminUser.save();
    }
    console.log(`Admin user already exists: ${adminUsername}`);
  }

  // 2. Ensure sample categories exist
  const categoryMap = new Map();
  let createdCategories = 0;

  for (const item of SAMPLE_CATEGORIES) {
    let category = await Category.findOne({ name: item.name });
    if (!category) {
      category = await Category.create(item);
      createdCategories += 1;
    }
    categoryMap.set(item.name, category);
  }
  console.log(`Categories ready (${createdCategories} created, ${SAMPLE_CATEGORIES.length - createdCategories} existing).`);

  // 3. Ensure sample products exist and keep adminUser.products in sync
  let createdProducts = 0;
  for (const item of SAMPLE_PRODUCTS) {
    const category = categoryMap.get(item.category);
    let product = await Product.findOne({ name: item.name });
    if (!product) {
      product = await Product.create({
        name: item.name,
        description: item.description,
        price: item.price,
        stock: item.stock,
        imageUrl: item.imageUrl,
        category: category._id,
        createdBy: adminUser._id,
      });
      createdProducts += 1;
    }

    await User.findByIdAndUpdate(adminUser._id, {
      $addToSet: { products: product._id },
    });
  }
  console.log(`Products ready (${createdProducts} created, ${SAMPLE_PRODUCTS.length - createdProducts} existing).`);
}

seedDatabase()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
